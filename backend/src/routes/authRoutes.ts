import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { env } from '../config/env';
import { getDatabase } from '../database/sqlite';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { validateBody } from '../middleware/validate';

const router = Router();

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[0-9]/, 'Password must include a number')
  .regex(/[^A-Za-z0-9]/, 'Password must include a special character');

const registerSchema = z.object({
  email: z.string().email(),
  password: strongPasswordSchema,
  displayName: z.string().min(1).max(100),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

const resetPasswordSchema = z.object({
  token: z.string().min(16, 'Invalid reset token'),
  newPassword: strongPasswordSchema,
});

function signToken(userId: string, email: string): string {
  return jwt.sign({ userId, email }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

router.post('/register', validateBody(registerSchema), async (req, res, next) => {
  try {
    const db = getDatabase();
    const { email, password, displayName } = req.body as z.infer<typeof registerSchema>;
    const normalizedEmail = email.toLowerCase().trim();

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail);
    if (existing) {
      throw new AppError(409, 'An account with this email already exists.', 'EMAIL_EXISTS');
    }

    const id = uuidv4();
    const passwordHash = await bcrypt.hash(password, 12);

    db.prepare(
      'INSERT INTO users (id, email, password_hash, display_name) VALUES (?, ?, ?, ?)',
    ).run(id, normalizedEmail, passwordHash, displayName.trim());

    const token = signToken(id, normalizedEmail);
    res.status(201).json({
      token,
      user: { id, email: normalizedEmail, displayName: displayName.trim() },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    const db = getDatabase();
    const { email, password } = req.body as z.infer<typeof loginSchema>;
    const normalizedEmail = email.toLowerCase().trim();

    const user = db
      .prepare('SELECT id, email, password_hash, display_name FROM users WHERE email = ?')
      .get(normalizedEmail) as
      | { id: string; email: string; password_hash: string; display_name: string }
      | undefined;

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    const token = signToken(user.id, user.email);
    res.json({
      token,
      user: { id: user.id, email: user.email, displayName: user.display_name },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', requireAuth, (_req, res) => {
  res.json({ message: 'Logged out successfully.' });
});

router.post('/forgot-password', validateBody(forgotPasswordSchema), (req, res) => {
  const db = getDatabase();
  const { email } = req.body as z.infer<typeof forgotPasswordSchema>;
  const normalizedEmail = email.toLowerCase().trim();

  const user = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(normalizedEmail) as { id: string } | undefined;

  let devResetToken: string | undefined;

  if (user) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

    db.prepare(
      'INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)',
    ).run(uuidv4(), user.id, tokenHash, expiresAt);

    if (!env.isProduction) {
      devResetToken = rawToken;
    }
  }

  res.json({
    message: 'If an account matches that email, a password reset link has been prepared.',
    ...(devResetToken ? { devResetToken } : {}),
  });
});

router.post('/reset-password', validateBody(resetPasswordSchema), async (req, res, next) => {
  try {
    const db = getDatabase();
    const { token, newPassword } = req.body as z.infer<typeof resetPasswordSchema>;
    const tokenHash = hashResetToken(token);

    const record = db
      .prepare(
        'SELECT id, user_id, expires_at, used_at FROM password_reset_tokens WHERE token_hash = ?',
      )
      .get(tokenHash) as
      | { id: string; user_id: string; expires_at: string; used_at: string | null }
      | undefined;

    if (!record || record.used_at || new Date(record.expires_at).getTime() < Date.now()) {
      throw new AppError(400, 'Reset token is invalid or has expired.', 'INVALID_RESET_TOKEN');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
      passwordHash,
      record.user_id,
    );
    db.prepare("UPDATE password_reset_tokens SET used_at = datetime('now') WHERE id = ?").run(
      record.id,
    );

    res.json({ message: 'Password has been reset successfully. You can now log in.' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, (req, res, next) => {
  try {
    const db = getDatabase();
    const user = db
      .prepare(
        'SELECT id, email, display_name, preferred_language, accessibility_prefs FROM users WHERE id = ?',
      )
      .get(req.user!.userId) as Record<string, unknown> | undefined;

    if (!user) {
      throw new AppError(404, 'User not found.', 'NOT_FOUND');
    }

    res.json({
      user: {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        preferredLanguage: user.preferred_language,
        accessibilityPrefs: JSON.parse(String(user.accessibility_prefs ?? '{}')),
      },
    });
  } catch (err) {
    next(err);
  }
});

export default router;
