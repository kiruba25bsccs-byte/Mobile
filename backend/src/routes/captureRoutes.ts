import { Router } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env';
import { getDatabase } from '../database/sqlite';
import { requireAuth } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';

const router = Router();
router.use(requireAuth);

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_AUDIO_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/wav',
  'audio/webm',
  'audio/ogg',
  'audio/aac',
]);

const storage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const userId = req.user!.userId;
    const lectureId = String(req.params.lectureId ?? 'misc');
    const dir = path.join(env.uploadDir, userId, lectureId);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || '';
    cb(null, `${Date.now()}-${uuidv4()}${ext}`);
  },
});

const imageUpload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new AppError(400, `Unsupported image format: ${file.mimetype}`, 'INVALID_FILE_TYPE'));
    }
  },
});

const audioUpload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_AUDIO_TYPES.has(file.mimetype) || file.mimetype.startsWith('audio/')) {
      cb(null, true);
    } else {
      cb(new AppError(400, `Unsupported audio format: ${file.mimetype}`, 'INVALID_FILE_TYPE'));
    }
  },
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

router.get('/lectures/:lectureId/captures', (req, res, next) => {
  try {
    verifyLectureOwnership(req.params.lectureId, req.user!.userId);
    const db = getDatabase();
    const captures = db
      .prepare('SELECT * FROM captures WHERE lecture_id = ? AND user_id = ? ORDER BY created_at DESC')
      .all(req.params.lectureId, req.user!.userId);
    res.json({ captures });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/lectures/:lectureId/captures/image',
  imageUpload.array('images', 10),
  (req, res, next) => {
    try {
      const lectureId = req.params.lectureId;
      const userId = req.user!.userId;
      verifyLectureOwnership(lectureId, userId);

      const files = (req.files as Express.Multer.File[]) ?? [];
      if (files.length === 0) {
        throw new AppError(400, 'No image files were uploaded.', 'NO_FILES');
      }

      const offsetSeconds = Number(req.body.offsetSeconds ?? 0) || 0;
      const db = getDatabase();
      const created: unknown[] = [];

      const insert = db.prepare(
        `INSERT INTO captures (id, lecture_id, user_id, type, file_path, mime_type, offset_seconds, processing_status)
         VALUES (?, ?, ?, 'board_photo', ?, ?, ?, 'queued')`,
      );

      for (const file of files) {
        const id = uuidv4();
        insert.run(id, lectureId, userId, file.path, file.mimetype, offsetSeconds);
        created.push(db.prepare('SELECT * FROM captures WHERE id = ?').get(id));
      }

      res.status(201).json({ captures: created });
    } catch (err) {
      next(err);
    }
  },
);

router.post(
  '/lectures/:lectureId/captures/audio',
  audioUpload.single('audio'),
  (req, res, next) => {
    try {
      const lectureId = req.params.lectureId;
      const userId = req.user!.userId;
      verifyLectureOwnership(lectureId, userId);

      const file = req.file;
      if (!file) {
        throw new AppError(400, 'No audio file was uploaded.', 'NO_FILE');
      }

      const offsetSeconds = Number(req.body.offsetSeconds ?? 0) || 0;
      const durationSeconds = Number(req.body.durationSeconds ?? 0) || 0;
      const db = getDatabase();
      const id = uuidv4();

      db.prepare(
        `INSERT INTO captures (id, lecture_id, user_id, type, file_path, mime_type, offset_seconds, processing_status)
         VALUES (?, ?, ?, 'audio', ?, ?, ?, 'queued')`,
      ).run(id, lectureId, userId, file.path, file.mimetype, offsetSeconds);

      if (durationSeconds > 0) {
        db.prepare(
          "UPDATE lectures SET duration_seconds = duration_seconds + ?, updated_at = datetime('now') WHERE id = ?",
        ).run(Math.round(durationSeconds), lectureId);
      }

      const capture = db.prepare('SELECT * FROM captures WHERE id = ?').get(id);
      res.status(201).json({ capture });
    } catch (err) {
      next(err);
    }
  },
);

router.get('/captures/:id/file', (req, res, next) => {
  try {
    const db = getDatabase();
    const capture = db
      .prepare('SELECT * FROM captures WHERE id = ? AND user_id = ?')
      .get(req.params.id, req.user!.userId) as
      | { file_path: string; mime_type: string }
      | undefined;

    if (!capture || !fs.existsSync(capture.file_path)) {
      throw new AppError(404, 'Capture file not found.', 'NOT_FOUND');
    }

    res.setHeader('Content-Type', capture.mime_type);
    res.sendFile(path.resolve(capture.file_path));
  } catch (err) {
    next(err);
  }
});

router.delete('/captures/:id', (req, res, next) => {
  try {
    const db = getDatabase();
    const capture = db
      .prepare('SELECT id, file_path FROM captures WHERE id = ? AND user_id = ?')
      .get(req.params.id, req.user!.userId) as { id: string; file_path: string } | undefined;

    if (!capture) {
      throw new AppError(404, 'Capture not found.', 'NOT_FOUND');
    }

    db.prepare('DELETE FROM captures WHERE id = ?').run(capture.id);
    if (fs.existsSync(capture.file_path)) {
      fs.unlinkSync(capture.file_path);
    }

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

export default router;
