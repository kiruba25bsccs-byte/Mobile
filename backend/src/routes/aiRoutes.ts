import { Router } from 'express';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDatabase } from '../database/sqlite';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { validateBody } from '../middleware/validate';
import {
  extractTextFromBoardImage,
  generateStructuredNotes,
  isOpenAIConfigured,
} from '../services/openaiService';

const router = Router();
router.use(requireAuth);

const saveOcrSchema = z.object({
  ocrText: z.string().max(100000),
});

const saveNotesSchema = z.object({
  title: z.string().min(1).max(200),
  contentMarkdown: z.string().max(200000),
  keyConcepts: z.array(z.object({ term: z.string(), definition: z.string() })).optional(),
  actionItems: z.array(z.string()).optional(),
});

function verifyLectureOwnership(lectureId: string, userId: string): Record<string, unknown> {
  const db = getDatabase();
  const lecture = db
    .prepare('SELECT * FROM lectures WHERE id = ? AND user_id = ?')
    .get(lectureId, userId) as Record<string, unknown> | undefined;
  if (!lecture) {
    throw new AppError(404, 'Lecture not found.', 'NOT_FOUND');
  }
  return lecture;
}

router.post('/lectures/:lectureId/captures/:captureId/ocr', async (req, res, next) => {
  const db = getDatabase();
  const { lectureId, captureId } = req.params;
  const userId = req.user!.userId;

  try {
    verifyLectureOwnership(lectureId, userId);

    const capture = db
      .prepare('SELECT * FROM captures WHERE id = ? AND lecture_id = ? AND user_id = ?')
      .get(captureId, lectureId, userId) as
      | { id: string; type: string; file_path: string; mime_type: string }
      | undefined;

    if (!capture) {
      throw new AppError(404, 'Capture not found.', 'NOT_FOUND');
    }
    if (capture.type !== 'board_photo') {
      throw new AppError(400, 'OCR can only be run on board photos.', 'INVALID_CAPTURE_TYPE');
    }
    if (!fs.existsSync(capture.file_path)) {
      throw new AppError(404, 'Original board image file is missing on disk.', 'FILE_NOT_FOUND');
    }

    if (!isOpenAIConfigured()) {
      const msg = 'OCR is unavailable because OPENAI_API_KEY is not configured on the server.';
      db.prepare(
        "UPDATE captures SET processing_status = 'failed', error_message = ? WHERE id = ?",
      ).run(msg, captureId);
      throw new AppError(503, msg, 'OCR_UNAVAILABLE');
    }

    db.prepare(
      "UPDATE captures SET processing_status = 'processing', error_message = '' WHERE id = ?",
    ).run(captureId);

    const ocrText = await extractTextFromBoardImage(capture.file_path, capture.mime_type);

    db.prepare(
      "UPDATE captures SET ocr_text = ?, processing_status = 'completed', error_message = '' WHERE id = ?",
    ).run(ocrText, captureId);
    db.prepare("UPDATE lectures SET updated_at = datetime('now') WHERE id = ?").run(lectureId);

    const updatedCapture = db.prepare('SELECT * FROM captures WHERE id = ?').get(captureId);
    res.json({ capture: updatedCapture, ocrText });
  } catch (err) {
    if (!(err instanceof AppError)) {
      const message = err instanceof Error ? err.message : 'OCR processing failed.';
      db.prepare(
        "UPDATE captures SET processing_status = 'failed', error_message = ? WHERE id = ?",
      ).run(message, captureId);
      next(new AppError(502, `OCR failed: ${message}`, 'OCR_FAILED'));
      return;
    }
    next(err);
  }
});

router.put(
  '/lectures/:lectureId/captures/:captureId/ocr',
  validateBody(saveOcrSchema),
  (req, res, next) => {
    try {
      const { lectureId, captureId } = req.params;
      const userId = req.user!.userId;
      verifyLectureOwnership(lectureId, userId);

      const { ocrText } = req.body as z.infer<typeof saveOcrSchema>;
      const db = getDatabase();

      const result = db
        .prepare(
          "UPDATE captures SET ocr_text = ?, processing_status = 'completed', error_message = '' WHERE id = ? AND lecture_id = ? AND user_id = ?",
        )
        .run(ocrText, captureId, lectureId, userId);

      if (result.changes === 0) {
        throw new AppError(404, 'Capture not found.', 'NOT_FOUND');
      }

      const capture = db.prepare('SELECT * FROM captures WHERE id = ?').get(captureId);
      res.json({ capture, message: 'OCR text saved successfully.' });
    } catch (err) {
      next(err);
    }
  },
);

router.post('/lectures/:lectureId/notes/generate', async (req, res, next) => {
  try {
    const { lectureId } = req.params;
    const userId = req.user!.userId;
    const lecture = verifyLectureOwnership(lectureId, userId);
    const db = getDatabase();

    const segments = db
      .prepare(
        'SELECT text FROM transcript_segments WHERE lecture_id = ? AND user_id = ? ORDER BY start_ms ASC',
      )
      .all(lectureId, userId) as Array<{ text: string }>;
    const transcript = segments.map((s) => s.text).join('\n').trim();

    const boardCaptures = db
      .prepare(
        "SELECT ocr_text FROM captures WHERE lecture_id = ? AND user_id = ? AND type = 'board_photo' AND ocr_text != '' ORDER BY offset_seconds ASC, created_at ASC",
      )
      .all(lectureId, userId) as Array<{ ocr_text: string }>;
    const boardText = boardCaptures.map((c) => c.ocr_text).join('\n\n---\n\n').trim();

    const title = String(lecture.title ?? 'Lecture Notes');
    const generated = await generateStructuredNotes({ title, transcript, boardText });

    const lastVersionRow = db
      .prepare('SELECT MAX(version) as maxVer FROM structured_notes WHERE lecture_id = ?')
      .get(lectureId) as { maxVer: number | null };
    const nextVersion = (lastVersionRow?.maxVer ?? 0) + 1;

    const noteId = uuidv4();
    db.prepare(
      `INSERT INTO structured_notes
        (id, lecture_id, user_id, version, title, content_markdown, key_concepts, action_items, is_edited)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    ).run(
      noteId,
      lectureId,
      userId,
      nextVersion,
      title,
      generated.contentMarkdown,
      JSON.stringify(generated.keyConcepts),
      JSON.stringify(generated.actionItems),
    );

    db.prepare(
      "UPDATE lectures SET summary = ?, status = 'ready', updated_at = datetime('now') WHERE id = ?",
    ).run(generated.summary, lectureId);

    const note = db.prepare('SELECT * FROM structured_notes WHERE id = ?').get(noteId) as Record<
      string,
      unknown
    >;

    res.status(201).json({
      note: {
        ...note,
        key_concepts: JSON.parse(String(note.key_concepts ?? '[]')),
        action_items: JSON.parse(String(note.action_items ?? '[]')),
      },
      summary: generated.summary,
      aiUsed: isOpenAIConfigured(),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/lectures/:lectureId/notes', (req, res, next) => {
  try {
    const { lectureId } = req.params;
    const userId = req.user!.userId;
    verifyLectureOwnership(lectureId, userId);

    const db = getDatabase();
    const note = db
      .prepare(
        'SELECT * FROM structured_notes WHERE lecture_id = ? AND user_id = ? ORDER BY version DESC LIMIT 1',
      )
      .get(lectureId, userId) as Record<string, unknown> | undefined;

    res.json({
      note: note
        ? {
            ...note,
            key_concepts: JSON.parse(String(note.key_concepts ?? '[]')),
            action_items: JSON.parse(String(note.action_items ?? '[]')),
          }
        : null,
    });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/lectures/:lectureId/notes',
  validateBody(saveNotesSchema),
  (req, res, next) => {
    try {
      const { lectureId } = req.params;
      const userId = req.user!.userId;
      verifyLectureOwnership(lectureId, userId);

      const { title, contentMarkdown, keyConcepts, actionItems } = req.body as z.infer<
        typeof saveNotesSchema
      >;
      const db = getDatabase();

      const lastVersionRow = db
        .prepare('SELECT MAX(version) as maxVer FROM structured_notes WHERE lecture_id = ?')
        .get(lectureId) as { maxVer: number | null };
      const nextVersion = (lastVersionRow?.maxVer ?? 0) + 1;

      const noteId = uuidv4();
      db.prepare(
        `INSERT INTO structured_notes
          (id, lecture_id, user_id, version, title, content_markdown, key_concepts, action_items, is_edited)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      ).run(
        noteId,
        lectureId,
        userId,
        nextVersion,
        title.trim(),
        contentMarkdown,
        JSON.stringify(keyConcepts ?? []),
        JSON.stringify(actionItems ?? []),
      );

      db.prepare("UPDATE lectures SET updated_at = datetime('now') WHERE id = ?").run(lectureId);

      const note = db.prepare('SELECT * FROM structured_notes WHERE id = ?').get(noteId) as Record<
        string,
        unknown
      >;

      res.json({
        note: {
          ...note,
          key_concepts: JSON.parse(String(note.key_concepts ?? '[]')),
          action_items: JSON.parse(String(note.action_items ?? '[]')),
        },
        message: 'Structured notes saved successfully.',
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
