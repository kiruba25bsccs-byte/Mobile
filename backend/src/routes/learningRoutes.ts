import { Router } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDatabase } from '../database/sqlite';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { validateBody } from '../middleware/validate';
import { getOpenAIClient, isOpenAIConfigured } from '../services/openaiService';
import { env } from '../config/env';

const router = Router();
router.use(requireAuth);

const createDefinitionSchema = z.object({
  term: z.string().min(1).max(160),
  definition: z.string().min(1).max(2000),
  category: z.enum(['definition', 'terminology', 'formula', 'concept', 'vocabulary']).optional(),
  isBookmarked: z.boolean().optional(),
});

const updateDefinitionSchema = z.object({
  term: z.string().min(1).max(160).optional(),
  definition: z.string().min(1).max(2000).optional(),
  category: z.enum(['definition', 'terminology', 'formula', 'concept', 'vocabulary']).optional(),
  isBookmarked: z.boolean().optional(),
});

function verifyLecture(lectureId: string, userId: string): Record<string, unknown> {
  const db = getDatabase();
  const lecture = db
    .prepare('SELECT * FROM lectures WHERE id = ? AND user_id = ?')
    .get(lectureId, userId) as Record<string, unknown> | undefined;
  if (!lecture) {
    throw new AppError(404, 'Lecture not found.', 'NOT_FOUND');
  }
  return lecture;
}

// DELETE notes for a lecture (Prompt 13)
router.delete('/lectures/:lectureId/notes', (req, res, next) => {
  try {
    verifyLecture(req.params.lectureId, req.user!.userId);
    const db = getDatabase();
    db.prepare('DELETE FROM structured_notes WHERE lecture_id = ? AND user_id = ?').run(
      req.params.lectureId,
      req.user!.userId,
    );
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

// GET summaries (Prompt 14)
router.get('/lectures/:lectureId/summaries', (req, res, next) => {
  try {
    verifyLecture(req.params.lectureId, req.user!.userId);
    const db = getDatabase();
    const rows = db
      .prepare(
        'SELECT * FROM lecture_summaries WHERE lecture_id = ? AND user_id = ? ORDER BY created_at DESC',
      )
      .all(req.params.lectureId, req.user!.userId) as Array<Record<string, unknown>>;

    res.json({
      summaries: rows.map((r) => ({
        ...r,
        topic_wise: JSON.parse(String(r.topic_wise ?? '[]')),
        important_points: JSON.parse(String(r.important_points ?? '[]')),
        key_takeaways: JSON.parse(String(r.key_takeaways ?? '[]')),
        is_ai_generated: Boolean(r.is_ai_generated),
      })),
    });
  } catch (err) {
    next(err);
  }
});

// POST generate AI summaries (Prompt 14)
router.post('/lectures/:lectureId/summaries/generate', async (req, res, next) => {
  try {
    const { lectureId } = req.params;
    const userId = req.user!.userId;
    const lecture = verifyLecture(lectureId, userId);
    const db = getDatabase();

    const segments = db
      .prepare('SELECT text FROM transcript_segments WHERE lecture_id = ? AND user_id = ? ORDER BY start_ms ASC')
      .all(lectureId, userId) as Array<{ text: string }>;
    const board = db
      .prepare("SELECT ocr_text FROM captures WHERE lecture_id = ? AND user_id = ? AND ocr_text != ''")
      .all(lectureId, userId) as Array<{ ocr_text: string }>;

    const combined = [
      ...segments.map((s) => s.text),
      ...board.map((b) => b.ocr_text),
    ]
      .join('\n')
      .trim();

    let shortSummary = '';
    let detailedSummary = '';
    let topicWise: string[] = [];
    let importantPoints: string[] = [];
    let revisionSummary = '';
    let keyTakeaways: string[] = [];
    let aiUsed = false;

    if (isOpenAIConfigured() && combined.length > 0) {
      aiUsed = true;
      const openai = getOpenAIClient();
      const completion = await openai.chat.completions.create({
        model: env.openaiModel,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'Summarize this classroom lecture for hearing-impaired students. Return JSON with keys: shortSummary (string), detailedSummary (string), topicWise (string[]), importantPoints (string[]), revisionSummary (string), keyTakeaways (string[]).',
          },
          {
            role: 'user',
            content: `Title: ${String(lecture.title)}\n\nContent:\n${combined}`,
          },
        ],
      });
      const parsed = JSON.parse(completion.choices[0]?.message?.content ?? '{}') as Record<string, unknown>;
      shortSummary = String(parsed.shortSummary ?? '');
      detailedSummary = String(parsed.detailedSummary ?? '');
      topicWise = Array.isArray(parsed.topicWise) ? parsed.topicWise.map(String) : [];
      importantPoints = Array.isArray(parsed.importantPoints) ? parsed.importantPoints.map(String) : [];
      revisionSummary = String(parsed.revisionSummary ?? '');
      keyTakeaways = Array.isArray(parsed.keyTakeaways) ? parsed.keyTakeaways.map(String) : [];
    } else {
      shortSummary = '[Demo / No AI Key] ' + (combined.slice(0, 240) || 'No lecture content captured yet.');
      detailedSummary = '[Demo / No AI Key] ' + (combined || 'Add transcripts or board OCR text to generate a real AI summary.');
      revisionSummary = 'Configure OPENAI_API_KEY on the backend to enable genuine AI summarization.';
    }

    const id = uuidv4();
    db.prepare(
      `INSERT INTO lecture_summaries
        (id, lecture_id, user_id, short_summary, detailed_summary, topic_wise, important_points, revision_summary, key_takeaways, is_ai_generated)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      lectureId,
      userId,
      shortSummary,
      detailedSummary,
      JSON.stringify(topicWise),
      JSON.stringify(importantPoints),
      revisionSummary,
      JSON.stringify(keyTakeaways),
      aiUsed ? 1 : 0,
    );

    db.prepare("UPDATE lectures SET summary = ?, updated_at = datetime('now') WHERE id = ?").run(
      shortSummary,
      lectureId,
    );

    const row = db.prepare('SELECT * FROM lecture_summaries WHERE id = ?').get(id) as Record<
      string,
      unknown
    >;

    res.status(201).json({
      summary: {
        ...row,
        topic_wise: JSON.parse(String(row.topic_wise ?? '[]')),
        important_points: JSON.parse(String(row.important_points ?? '[]')),
        key_takeaways: JSON.parse(String(row.key_takeaways ?? '[]')),
        is_ai_generated: Boolean(row.is_ai_generated),
      },
      aiUsed,
    });
  } catch (err) {
    next(err);
  }
});

// GET definitions (Prompt 15)
router.get('/definitions', (req, res) => {
  const db = getDatabase();
  const q = String(req.query.q ?? '').trim();
  const bookmarked = req.query.bookmarked === 'true';
  const lectureId = String(req.query.lectureId ?? '').trim();

  const conditions = ['d.user_id = ?'];
  const params: unknown[] = [req.user!.userId];

  if (q) {
    conditions.push('(d.term LIKE ? OR d.definition LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }
  if (bookmarked) {
    conditions.push('d.is_bookmarked = 1');
  }
  if (lectureId) {
    conditions.push('d.lecture_id = ?');
    params.push(lectureId);
  }

  const rows = db
    .prepare(
      `SELECT d.*, l.title as lecture_title
       FROM definitions d
       JOIN lectures l ON l.id = d.lecture_id
       WHERE ${conditions.join(' AND ')}
       ORDER BY d.is_bookmarked DESC, d.updated_at DESC`,
    )
    .all(...params) as Array<Record<string, unknown>>;

  res.json({
    definitions: rows.map((r) => ({ ...r, is_bookmarked: Boolean(r.is_bookmarked) })),
  });
});

// POST definition (Prompt 15)
router.post(
  '/lectures/:lectureId/definitions',
  validateBody(createDefinitionSchema),
  (req, res, next) => {
    try {
      verifyLecture(req.params.lectureId, req.user!.userId);
      const { term, definition, category, isBookmarked } = req.body as z.infer<
        typeof createDefinitionSchema
      >;
      const id = uuidv4();
      const db = getDatabase();

      db.prepare(
        `INSERT INTO definitions (id, lecture_id, user_id, term, definition, category, is_bookmarked)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        req.params.lectureId,
        req.user!.userId,
        term.trim(),
        definition.trim(),
        category ?? 'concept',
        isBookmarked ? 1 : 0,
      );

      const created = db
        .prepare(
          'SELECT d.*, l.title as lecture_title FROM definitions d JOIN lectures l ON l.id = d.lecture_id WHERE d.id = ?',
        )
        .get(id) as Record<string, unknown>;

      res.status(201).json({
        definition: { ...created, is_bookmarked: Boolean(created.is_bookmarked) },
      });
    } catch (err) {
      next(err);
    }
  },
);

// PUT definition / toggle bookmark (Prompt 15)
router.put('/definitions/:id', validateBody(updateDefinitionSchema), (req, res, next) => {
  try {
    const db = getDatabase();
    const existing = db
      .prepare('SELECT * FROM definitions WHERE id = ? AND user_id = ?')
      .get(req.params.id, req.user!.userId) as Record<string, unknown> | undefined;

    if (!existing) {
      throw new AppError(404, 'Definition not found.', 'NOT_FOUND');
    }

    const body = req.body as z.infer<typeof updateDefinitionSchema>;
    db.prepare(
      `UPDATE definitions
       SET term = ?, definition = ?, category = ?, is_bookmarked = ?, updated_at = datetime('now')
       WHERE id = ? AND user_id = ?`,
    ).run(
      body.term !== undefined ? body.term.trim() : existing.term,
      body.definition !== undefined ? body.definition.trim() : existing.definition,
      body.category !== undefined ? body.category : existing.category,
      body.isBookmarked !== undefined ? (body.isBookmarked ? 1 : 0) : existing.is_bookmarked,
      req.params.id,
      req.user!.userId,
    );

    const updated = db
      .prepare(
        'SELECT d.*, l.title as lecture_title FROM definitions d JOIN lectures l ON l.id = d.lecture_id WHERE d.id = ?',
      )
      .get(req.params.id) as Record<string, unknown>;

    res.json({
      definition: { ...updated, is_bookmarked: Boolean(updated.is_bookmarked) },
    });
  } catch (err) {
    next(err);
  }
});

// DELETE definition (Prompt 15)
router.delete('/definitions/:id', (req, res, next) => {
  try {
    const db = getDatabase();
    const result = db
      .prepare('DELETE FROM definitions WHERE id = ? AND user_id = ?')
      .run(req.params.id, req.user!.userId);
    if (result.changes === 0) {
      throw new AppError(404, 'Definition not found.', 'NOT_FOUND');
    }
    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
