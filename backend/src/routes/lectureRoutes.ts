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
  title: z.string().min(1, 'Lecture title is required').max(200),
  subject: z.string().max(120).optional().default(''),
  lecturerName: z.string().max(120).optional().default(''),
  description: z.string().max(2000).optional().default(''),
  courseId: z.string().uuid().optional().nullable(),
  lectureDate: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

const updateLectureSchema = createLectureSchema.partial();

const SORT_MAP: Record<string, string> = {
  date_desc: 'lecture_date DESC, created_at DESC',
  date_asc: 'lecture_date ASC, created_at ASC',
  title_asc: 'title COLLATE NOCASE ASC',
  title_desc: 'title COLLATE NOCASE DESC',
};

function mapLecture(row: Record<string, unknown>) {
  return {
    ...row,
    tags: JSON.parse(String(row.tags ?? '[]')),
  };
}

router.get('/', (req, res) => {
  const db = getDatabase();
  const q = String(req.query.q ?? '').trim();
  const subject = String(req.query.subject ?? '').trim();
  const date = String(req.query.date ?? '').trim();
  const sortKey = String(req.query.sort ?? 'date_desc');
  const orderBy = SORT_MAP[sortKey] ?? SORT_MAP.date_desc;

  const conditions: string[] = ['user_id = ?'];
  const params: unknown[] = [req.user!.userId];

  if (q) {
    conditions.push(
      '(title LIKE ? OR subject LIKE ? OR lecturer_name LIKE ? OR description LIKE ?)',
    );
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  if (subject) {
    conditions.push('subject = ?');
    params.push(subject);
  }
  if (date) {
    conditions.push('lecture_date LIKE ?');
    params.push(`${date}%`);
  }

  const rows = db
    .prepare(
      `SELECT * FROM lectures WHERE ${conditions.join(' AND ')} ORDER BY ${orderBy}`,
    )
    .all(...params) as Array<Record<string, unknown>>;

  res.json({ lectures: rows.map(mapLecture) });
});

router.post('/', validateBody(createLectureSchema), (req, res) => {
  const db = getDatabase();
  const { title, subject, lecturerName, description, courseId, lectureDate, tags } =
    req.body as z.infer<typeof createLectureSchema>;
  const id = uuidv4();
  const date = lectureDate ?? new Date().toISOString();

  db.prepare(
    `INSERT INTO lectures
      (id, user_id, course_id, title, subject, lecturer_name, description, lecture_date, tags)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    req.user!.userId,
    courseId ?? null,
    title.trim(),
    (subject ?? '').trim(),
    (lecturerName ?? '').trim(),
    (description ?? '').trim(),
    date,
    JSON.stringify(tags ?? []),
  );

  const created = db.prepare('SELECT * FROM lectures WHERE id = ?').get(id) as Record<
    string,
    unknown
  >;
  res.status(201).json({ lecture: mapLecture(created) });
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
      lecture: mapLecture(lecture),
      captures,
      segments,
      notes: notes ?? null,
    });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', validateBody(updateLectureSchema), (req, res, next) => {
  try {
    const db = getDatabase();
    const existing = db
      .prepare('SELECT * FROM lectures WHERE id = ? AND user_id = ?')
      .get(req.params.id, req.user!.userId) as Record<string, unknown> | undefined;

    if (!existing) {
      throw new AppError(404, 'Lecture not found.', 'NOT_FOUND');
    }

    const body = req.body as z.infer<typeof updateLectureSchema>;
    db.prepare(
      `UPDATE lectures
       SET title = ?,
           subject = ?,
           lecturer_name = ?,
           description = ?,
           lecture_date = ?,
           tags = ?,
           updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`,
    ).run(
      body.title !== undefined ? body.title.trim() : existing.title,
      body.subject !== undefined ? body.subject.trim() : existing.subject,
      body.lecturerName !== undefined ? body.lecturerName.trim() : existing.lecturer_name,
      body.description !== undefined ? body.description.trim() : existing.description,
      body.lectureDate !== undefined ? body.lectureDate : existing.lecture_date,
      body.tags !== undefined ? JSON.stringify(body.tags) : existing.tags,
      req.params.id,
      req.user!.userId,
    );

    const updated = db.prepare('SELECT * FROM lectures WHERE id = ?').get(req.params.id) as Record<
      string,
      unknown
    >;
    res.json({ lecture: mapLecture(updated) });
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
