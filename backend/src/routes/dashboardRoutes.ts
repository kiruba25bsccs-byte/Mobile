import { Router } from 'express';
import { getDatabase } from '../database/sqlite';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

const router = Router();
router.use(requireAuth);

router.get('/', (req, res, next) => {
  try {
    const db = getDatabase();
    const userId = req.user!.userId;

    const user = db
      .prepare('SELECT id, email, display_name, preferred_language FROM users WHERE id = ?')
      .get(userId) as
      | { id: string; email: string; display_name: string; preferred_language: string }
      | undefined;

    if (!user) {
      throw new AppError(404, 'User not found.', 'NOT_FOUND');
    }

    const totalLectures = (
      db.prepare('SELECT COUNT(*) as count FROM lectures WHERE user_id = ?').get(userId) as {
        count: number;
      }
    ).count;

    const totalNotes = (
      db.prepare('SELECT COUNT(*) as count FROM structured_notes WHERE user_id = ?').get(userId) as {
        count: number;
      }
    ).count;

    const notesWithConcepts = db
      .prepare('SELECT key_concepts FROM structured_notes WHERE user_id = ?')
      .all(userId) as Array<{ key_concepts: string }>;

    const savedDefinitions = notesWithConcepts.reduce((sum, row) => {
      try {
        const parsed = JSON.parse(row.key_concepts || '[]') as unknown[];
        return sum + (Array.isArray(parsed) ? parsed.length : 0);
      } catch {
        return sum;
      }
    }, 0);

    const recentLectures = (
      db
        .prepare(
          'SELECT id, title, lecture_date, duration_seconds, status, summary, tags, created_at FROM lectures WHERE user_id = ? ORDER BY lecture_date DESC, created_at DESC LIMIT 5',
        )
        .all(userId) as Array<Record<string, unknown>>
    ).map((row) => ({
      ...row,
      tags: JSON.parse(String(row.tags ?? '[]')),
    }));

    const recentSummaries = db
      .prepare(
        "SELECT id, title, summary, lecture_date FROM lectures WHERE user_id = ? AND summary IS NOT NULL AND summary != '' ORDER BY updated_at DESC LIMIT 3",
      )
      .all(userId);

    const recentActivity = db
      .prepare(
        `
        SELECT 'lecture' as type, id, title as label, created_at as timestamp
        FROM lectures WHERE user_id = ?
        UNION ALL
        SELECT 'note' as type, id, title as label, created_at as timestamp
        FROM structured_notes WHERE user_id = ?
        ORDER BY timestamp DESC
        LIMIT 6
        `,
      )
      .all(userId, userId);

    res.json({
      profile: {
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        preferredLanguage: user.preferred_language,
      },
      stats: {
        totalLectures,
        totalNotes,
        savedDefinitions,
      },
      recentLectures,
      recentSummaries,
      recentActivity,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
