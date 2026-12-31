import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDatabase } from '../database/sqlite';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';
import { validateBody } from '../middleware/validate';
import { requireAuth } from '../middleware/auth';

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  displayName: z.string().min(1).max(100),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function signToken(userId: string, email: string): string {
  return jwt.sign({ userId, email }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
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
