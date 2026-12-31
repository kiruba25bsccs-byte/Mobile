import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { z } from 'zod';
import { getDatabase } from '../database/sqlite';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { validateBody } from '../middleware/validate';

const router = Router();
router.use(requireAuth);

const updateProfileSchema = z.object({
  displayName: z.string().min(1, 'Name cannot be empty').max(100),
  preferredLanguage: z.string().min(2).max(16).optional(),
  accessibilityPrefs: z.record(z.unknown()).optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must include an uppercase letter')
    .regex(/[a-z]/, 'Password must include a lowercase letter')
    .regex(/[0-9]/, 'Password must include a number')
    .regex(/[^A-Za-z0-9]/, 'Password must include a special character'),
});

router.put('/profile', validateBody(updateProfileSchema), (req, res, next) => {
  try {
    const db = getDatabase();
    const { displayName, preferredLanguage, accessibilityPrefs } = req.body as z.infer<
      typeof updateProfileSchema
    >;

    const existing = db
      .prepare('SELECT preferred_language, accessibility_prefs FROM users WHERE id = ?')
      .get(req.user!.userId) as
      | { preferred_language: string; accessibility_prefs: string }
      | undefined;

    if (!existing) {
      throw new AppError(404, 'User not found.', 'NOT_FOUND');
    }

    db.prepare(
      `UPDATE users
       SET display_name = ?,
           preferred_language = ?,
           accessibility_prefs = ?,
           updated_at = datetime('now')
       WHERE id = ?`,
    ).run(
      displayName.trim(),
      preferredLanguage ?? existing.preferred_language,
      accessibilityPrefs
        ? JSON.stringify(accessibilityPrefs)
        : existing.accessibility_prefs,
      req.user!.userId,
    );

    const updated = db
      .prepare(
        'SELECT id, email, display_name, preferred_language, accessibility_prefs FROM users WHERE id = ?',
      )
      .get(req.user!.userId) as Record<string, unknown>;

    res.json({
      user: {
        id: updated.id,
        email: updated.email,
        displayName: updated.display_name,
        preferredLanguage: updated.preferred_language,
        accessibilityPrefs: JSON.parse(String(updated.accessibility_prefs ?? '{}')),
      },
      message: 'Profile updated successfully.',
    });
  } catch (err) {
    next(err);
  }
});

router.post('/profile/change-password', validateBody(changePasswordSchema), async (req, res, next) => {
  try {
    const db = getDatabase();
    const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>;

    const user = db
      .prepare('SELECT password_hash FROM users WHERE id = ?')
      .get(req.user!.userId) as { password_hash: string } | undefined;

    if (!user || !(await bcrypt.compare(currentPassword, user.password_hash))) {
      throw new AppError(401, 'Current password is incorrect.', 'INVALID_PASSWORD');
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
      newHash,
      req.user!.userId,
    );

    res.json({ message: 'Password changed successfully.' });
  } catch (err) {
    next(err);
  }
});

router.get('/notifications', (req, res) => {
  const db = getDatabase();
  const rows = db
    .prepare(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
    )
    .all(req.user!.userId) as Array<Record<string, unknown>>;

  res.json({
    notifications: rows.map((r) => ({ ...r, is_read: Boolean(r.is_read) })),
  });
});

router.post('/notifications/:id/read', (req, res, next) => {
  try {
    const db = getDatabase();
    const result = db
      .prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?')
      .run(req.params.id, req.user!.userId);
    if (result.changes === 0) {
      throw new AppError(404, 'Notification not found.', 'NOT_FOUND');
    }
    res.json({ message: 'Notification marked as read.' });
  } catch (err) {
    next(err);
  }
});

router.delete('/notifications', (req, res) => {
  const db = getDatabase();
  db.prepare('DELETE FROM notifications WHERE user_id = ?').run(req.user!.userId);
  res.status(204).send();
});

export default router;
