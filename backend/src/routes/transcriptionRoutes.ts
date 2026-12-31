import { Router } from 'express';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { getDatabase } from '../database/sqlite';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { validateBody } from '../middleware/validate';
import { isOpenAIConfigured, transcribeAudioFile } from '../services/openaiService';

const router = Router();
router.use(requireAuth);

const saveTranscriptSchema = z.object({
  text: z.string().max(100000, 'Transcript text is too long'),
  captureId: z.string().uuid().optional().nullable(),
});

function verifyLectureOwnership(lectureId: string, userId: string): void {
  const db = getDatabase();
  const lecture = db
    .prepare('SELECT id FROM lectures WHERE id = ? AND user_id = ?')
    .get(lectureId, userId);
  if (!lecture) {
    throw new AppError(404, 'Lecture not found.', 'NOT_FOUND');
  }
}

router.post('/lectures/:lectureId/captures/:captureId/transcribe', async (req, res, next) => {
  const db = getDatabase();
  const { lectureId, captureId } = req.params;
  const userId = req.user!.userId;

  try {
    verifyLectureOwnership(lectureId, userId);

    const capture = db
      .prepare('SELECT * FROM captures WHERE id = ? AND lecture_id = ? AND user_id = ?')
      .get(captureId, lectureId, userId) as
      | { id: string; type: string; file_path: string; processing_status: string }
      | undefined;

    if (!capture) {
      throw new AppError(404, 'Audio capture not found.', 'NOT_FOUND');
    }
    if (capture.type !== 'audio') {
      throw new AppError(400, 'Only audio captures can be transcribed.', 'INVALID_CAPTURE_TYPE');
    }
    if (!fs.existsSync(capture.file_path)) {
      throw new AppError(404, 'Original audio file is missing on disk.', 'FILE_NOT_FOUND');
    }

    if (!isOpenAIConfigured()) {
      const msg =
        'Speech-to-text transcription is unavailable because OPENAI_API_KEY is not configured on the server.';
      db.prepare(
        "UPDATE captures SET processing_status = 'failed', error_message = ? WHERE id = ?",
      ).run(msg, captureId);
      throw new AppError(503, msg, 'TRANSCRIPTION_UNAVAILABLE');
    }

    db.prepare(
      "UPDATE captures SET processing_status = 'processing', error_message = '' WHERE id = ?",
    ).run(captureId);

    const result = await transcribeAudioFile(capture.file_path);

    // Replace previous segments for this capture while preserving the original audio file
    db.prepare('DELETE FROM transcript_segments WHERE capture_id = ? AND user_id = ?').run(
      captureId,
      userId,
    );

    const insertSegment = db.prepare(
      `INSERT INTO transcript_segments
        (id, lecture_id, capture_id, user_id, speaker_label, start_ms, end_ms, text, confidence)
       VALUES (?, ?, ?, ?, 'Lecturer', ?, ?, ?, 1.0)`,
    );

    for (const seg of result.segments) {
      insertSegment.run(uuidv4(), lectureId, captureId, userId, seg.startMs, seg.endMs, seg.text);
    }

    db.prepare(
      "UPDATE captures SET processing_status = 'completed', error_message = '' WHERE id = ?",
    ).run(captureId);
    db.prepare("UPDATE lectures SET updated_at = datetime('now') WHERE id = ?").run(lectureId);

    const updatedCapture = db.prepare('SELECT * FROM captures WHERE id = ?').get(captureId);
    const segments = db
      .prepare('SELECT * FROM transcript_segments WHERE capture_id = ? ORDER BY start_ms ASC')
      .all(captureId);

    res.json({
      capture: updatedCapture,
      segments,
      fullText: result.text,
    });
  } catch (err) {
    if (!(err instanceof AppError)) {
      const message = err instanceof Error ? err.message : 'Transcription failed.';
      db.prepare(
        "UPDATE captures SET processing_status = 'failed', error_message = ? WHERE id = ?",
      ).run(message, captureId);
      next(new AppError(502, `Transcription failed: ${message}`, 'TRANSCRIPTION_FAILED'));
      return;
    }
    next(err);
  }
});

router.get('/lectures/:lectureId/transcript', (req, res, next) => {
  try {
    const { lectureId } = req.params;
    const userId = req.user!.userId;
    verifyLectureOwnership(lectureId, userId);

    const db = getDatabase();
    const segments = db
      .prepare(
        'SELECT * FROM transcript_segments WHERE lecture_id = ? AND user_id = ? ORDER BY start_ms ASC, created_at ASC',
      )
      .all(lectureId, userId) as Array<{ text: string }>;

    const fullText = segments.map((s) => s.text).join('\n').trim();
    res.json({ segments, fullText });
  } catch (err) {
    next(err);
  }
});

router.put(
  '/lectures/:lectureId/transcript',
  validateBody(saveTranscriptSchema),
  (req, res, next) => {
    try {
      const { lectureId } = req.params;
      const userId = req.user!.userId;
      verifyLectureOwnership(lectureId, userId);

      const { text, captureId } = req.body as z.infer<typeof saveTranscriptSchema>;
      const db = getDatabase();

      db.prepare('DELETE FROM transcript_segments WHERE lecture_id = ? AND user_id = ?').run(
        lectureId,
        userId,
      );

      const lines = text
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      const insertSegment = db.prepare(
        `INSERT INTO transcript_segments
          (id, lecture_id, capture_id, user_id, speaker_label, start_ms, end_ms, text, confidence)
         VALUES (?, ?, ?, ?, 'Lecturer', ?, ?, ?, 1.0)`,
      );

      lines.forEach((line, index) => {
        insertSegment.run(
          uuidv4(),
          lectureId,
          captureId ?? null,
          userId,
          index * 1000,
          (index + 1) * 1000,
          line,
        );
      });

      db.prepare("UPDATE lectures SET updated_at = datetime('now') WHERE id = ?").run(lectureId);

      const segments = db
        .prepare(
          'SELECT * FROM transcript_segments WHERE lecture_id = ? AND user_id = ? ORDER BY start_ms ASC',
        )
        .all(lectureId, userId);

      res.json({
        segments,
        fullText: lines.join('\n'),
        message: 'Transcript saved successfully.',
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
