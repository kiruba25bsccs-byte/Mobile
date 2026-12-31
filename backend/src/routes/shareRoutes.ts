import crypto from 'crypto';
import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDatabase } from '../database/sqlite';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { validateBody } from '../middleware/validate';

const router = Router();

const createShareSchema = z.object({
  expiresInDays: z.number().int().min(1).max(365).optional(),
});

// Public read-only endpoint — NO auth required, NO private user info exposed
router.get('/shared/:token', (req, res, next) => {
  try {
    const db = getDatabase();
    const token = String(req.params.token ?? '').trim();

    const share = db
      .prepare(
        `SELECT id, lecture_id, permission, expires_at, is_revoked
         FROM share_links
         WHERE token = ?`,
      )
      .get(token) as
      | {
          id: string;
          lecture_id: string;
          permission: string;
          expires_at: string | null;
          is_revoked: number;
        }
      | undefined;

    if (!share || share.is_revoked) {
      throw new AppError(404, 'This share link is invalid or has been revoked.', 'SHARE_NOT_FOUND');
    }

    if (share.expires_at && new Date(share.expires_at).getTime() < Date.now()) {
      throw new AppError(410, 'This share link has expired.', 'SHARE_EXPIRED');
    }

    const lecture = db
      .prepare(
        'SELECT title, subject, lecturer_name, lecture_date, summary FROM lectures WHERE id = ?',
      )
      .get(share.lecture_id) as Record<string, unknown> | undefined;

    if (!lecture) {
      throw new AppError(404, 'Shared lecture not found.', 'NOT_FOUND');
    }

    const note = db
      .prepare(
        'SELECT title, content_markdown, key_concepts, action_items, created_at FROM structured_notes WHERE lecture_id = ? ORDER BY version DESC LIMIT 1',
      )
      .get(share.lecture_id) as Record<string, unknown> | undefined;

    const definitions = db
      .prepare(
        'SELECT term, definition, category FROM definitions WHERE lecture_id = ? ORDER BY created_at ASC',
      )
      .all(share.lecture_id);

    res.json({
      lecture,
      note: note
        ? {
            title: note.title,
            content_markdown: note.content_markdown,
            key_concepts: JSON.parse(String(note.key_concepts ?? '[]')),
            action_items: JSON.parse(String(note.action_items ?? '[]')),
            created_at: note.created_at,
          }
        : null,
      definitions,
      permission: share.permission,
    });
  } catch (err) {
    next(err);
  }
});

// Protected share management routes
router.post(
  '/lectures/:lectureId/shares',
  requireAuth,
  validateBody(createShareSchema),
  (req, res, next) => {
    try {
      const db = getDatabase();
      const { lectureId } = req.params;
      const userId = req.user!.userId;

      const lecture = db
        .prepare('SELECT id, title FROM lectures WHERE id = ? AND user_id = ?')
        .get(lectureId, userId) as { id: string; title: string } | undefined;

      if (!lecture) {
        throw new AppError(404, 'Lecture not found.', 'NOT_FOUND');
      }

      const { expiresInDays } = req.body as z.infer<typeof createShareSchema>;
      const id = uuidv4();
      const token = crypto.randomBytes(24).toString('hex');
      const expiresAt = expiresInDays
        ? new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000).toISOString()
        : null;

      db.prepare(
        `INSERT INTO share_links (id, lecture_id, created_by, token, permission, expires_at, is_revoked)
         VALUES (?, ?, ?, ?, 'view', ?, 0)`,
      ).run(id, lectureId, userId, token, expiresAt);

      const created = db
        .prepare(
          'SELECT id, lecture_id, token, permission, expires_at, is_revoked, created_at FROM share_links WHERE id = ?',
        )
        .get(id) as Record<string, unknown>;

      res.status(201).json({
        share: {
          ...created,
          lecture_title: lecture.title,
          is_revoked: Boolean(created.is_revoked),
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

router.get('/shares', requireAuth, (req, res) => {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT s.id, s.lecture_id, s.token, s.permission, s.expires_at, s.is_revoked, s.created_at, l.title as lecture_title
       FROM share_links s
       JOIN lectures l ON l.id = s.lecture_id
       WHERE s.created_by = ? AND s.is_revoked = 0
       ORDER BY s.created_at DESC`,
    )
    .all(req.user!.userId) as Array<Record<string, unknown>>;

  res.json({
    shares: rows.map((r) => ({ ...r, is_revoked: Boolean(r.is_revoked) })),
  });
});

router.post('/shares/:id/revoke', requireAuth, (req, res, next) => {
  try {
    const db = getDatabase();
    const result = db
      .prepare('UPDATE share_links SET is_revoked = 1 WHERE id = ? AND created_by = ?')
      .run(req.params.id, req.user!.userId);

    if (result.changes === 0) {
      throw new AppError(404, 'Share link not found.', 'NOT_FOUND');
    }

    res.json({ message: 'Share link revoked successfully.' });
  } catch (err) {
    next(err);
  }
});

export default router;
