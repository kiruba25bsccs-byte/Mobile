import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDatabase } from '../database/sqlite';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { validateBody } from '../middleware/validate';

const router = Router();
router.use(requireAuth);

const createLectureSchema = z.object({
  title: z.string().min(1).max(200),
  courseId: z.string().uuid().optional().nullable(),
  lectureDate: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

router.get('/', (req, res) => {
  const db = getDatabase();
  const rows = db
    .prepare(
      'SELECT * FROM lectures WHERE user_id = ? ORDER BY lecture_date DESC, created_at DESC',
    )
    .all(req.user!.userId) as Array<Record<string, unknown>>;

  res.json({
    lectures: rows.map((r) => ({
      ...r,
      tags: JSON.parse(String(r.tags ?? '[]')),
    })),
  });
});

router.post('/', validateBody(createLectureSchema), (req, res) => {
  const db = getDatabase();
  const { title, courseId, lectureDate, tags } = req.body as z.infer<typeof createLectureSchema>;
  const id = uuidv4();
  const date = lectureDate ?? new Date().toISOString();

  db.prepare(
    'INSERT INTO lectures (id, user_id, course_id, title, lecture_date, tags) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(id, req.user!.userId, courseId ?? null, title.trim(), date, JSON.stringify(tags ?? []));

  const created = db.prepare('SELECT * FROM lectures WHERE id = ?').get(id) as Record<
    string,
    unknown
  >;
  res.status(201).json({
    lecture: { ...created, tags: JSON.parse(String(created.tags ?? '[]')) },
  });
});

router.get('/:id', (req, res, next) => {
  try {
    const db = getDatabase();
    const lecture = db
      .prepare('SELECT * FROM lectures WHERE id = ? AND user_id = ?')
      .get(req.params.id, req.user!.userId) as Record<string, unknown> | undefined;

    if (!lecture) {
      throw new AppError(404, 'Lecture not found.', 'NOT_FOUND');
    }

    const captures = db
      .prepare('SELECT * FROM captures WHERE lecture_id = ? ORDER BY offset_seconds ASC')
      .all(req.params.id);
    const segments = db
      .prepare('SELECT * FROM transcript_segments WHERE lecture_id = ? ORDER BY start_ms ASC')
      .all(req.params.id);
    const notes = db
      .prepare(
        'SELECT * FROM structured_notes WHERE lecture_id = ? ORDER BY version DESC LIMIT 1',
      )
      .get(req.params.id);

    res.json({
      lecture: { ...lecture, tags: JSON.parse(String(lecture.tags ?? '[]')) },
      captures,
      segments,
      notes: notes ?? null,
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', (req, res, next) => {
  try {
    const db = getDatabase();
    const result = db
      .prepare('DELETE FROM lectures WHERE id = ? AND user_id = ?')
      .run(req.params.id, req.user!.userId);

    if (result.changes === 0) {
      throw new AppError(404, 'Lecture not found.', 'NOT_FOUND');
    }

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
