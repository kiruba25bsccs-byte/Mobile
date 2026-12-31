import { Router } from 'express';
import { getDatabase } from '../database/sqlite';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

interface SearchResult {
  id: string;
  type: 'lecture' | 'transcript' | 'note' | 'definition' | 'summary';
  lectureId: string;
  lectureTitle: string;
  title: string;
  snippet: string;
  timestamp: string;
}

router.get('/search', (req, res) => {
  const db = getDatabase();
  const userId = req.user!.userId;
  const q = String(req.query.q ?? '').trim();
  const typeFilter = String(req.query.type ?? 'all').toLowerCase();
  const sort = String(req.query.sort ?? 'recent').toLowerCase();

  if (!q) {
    res.json({ results: [] });
    return;
  }

  const like = `%${q}%`;
  const results: SearchResult[] = [];

  if (typeFilter === 'all' || typeFilter === 'lecture') {
    const lectures = db
      .prepare(
        `SELECT id, title, subject, description, updated_at
         FROM lectures
         WHERE user_id = ? AND (title LIKE ? OR subject LIKE ? OR description LIKE ? OR lecturer_name LIKE ?)
         LIMIT 25`,
      )
      .all(userId, like, like, like, like) as Array<Record<string, unknown>>;

    for (const r of lectures) {
      results.push({
        id: String(r.id),
        type: 'lecture',
        lectureId: String(r.id),
        lectureTitle: String(r.title),
        title: String(r.title),
        snippet: String(r.description || r.subject || 'Lecture record'),
        timestamp: String(r.updated_at ?? ''),
      });
    }
  }

  if (typeFilter === 'all' || typeFilter === 'transcript') {
    const segments = db
      .prepare(
        `SELECT t.id, t.lecture_id, t.text, t.created_at, l.title as lecture_title
         FROM transcript_segments t
         JOIN lectures l ON l.id = t.lecture_id
         WHERE t.user_id = ? AND t.text LIKE ?
         LIMIT 25`,
      )
      .all(userId, like) as Array<Record<string, unknown>>;

    for (const r of segments) {
      results.push({
        id: String(r.id),
        type: 'transcript',
        lectureId: String(r.lecture_id),
        lectureTitle: String(r.lecture_title),
        title: `Transcript — ${String(r.lecture_title)}`,
        snippet: String(r.text).slice(0, 220),
        timestamp: String(r.created_at ?? ''),
      });
    }
  }

  if (typeFilter === 'all' || typeFilter === 'note') {
    const notes = db
      .prepare(
        `SELECT n.id, n.lecture_id, n.title, n.content_markdown, n.created_at, l.title as lecture_title
         FROM structured_notes n
         JOIN lectures l ON l.id = n.lecture_id
         WHERE n.user_id = ? AND (n.title LIKE ? OR n.content_markdown LIKE ?)
         LIMIT 25`,
      )
      .all(userId, like, like) as Array<Record<string, unknown>>;

    for (const r of notes) {
      results.push({
        id: String(r.id),
        type: 'note',
        lectureId: String(r.lecture_id),
        lectureTitle: String(r.lecture_title),
        title: String(r.title),
        snippet: String(r.content_markdown).slice(0, 220),
        timestamp: String(r.created_at ?? ''),
      });
    }
  }

  if (typeFilter === 'all' || typeFilter === 'definition') {
    const defs = db
      .prepare(
        `SELECT d.id, d.lecture_id, d.term, d.definition, d.updated_at, l.title as lecture_title
         FROM definitions d
         JOIN lectures l ON l.id = d.lecture_id
         WHERE d.user_id = ? AND (d.term LIKE ? OR d.definition LIKE ?)
         LIMIT 25`,
      )
      .all(userId, like, like) as Array<Record<string, unknown>>;

    for (const r of defs) {
      results.push({
        id: String(r.id),
        type: 'definition',
        lectureId: String(r.lecture_id),
        lectureTitle: String(r.lecture_title),
        title: String(r.term),
        snippet: String(r.definition).slice(0, 220),
        timestamp: String(r.updated_at ?? ''),
      });
    }
  }

  if (typeFilter === 'all' || typeFilter === 'summary') {
    const sums = db
      .prepare(
        `SELECT s.id, s.lecture_id, s.short_summary, s.detailed_summary, s.created_at, l.title as lecture_title
         FROM lecture_summaries s
         JOIN lectures l ON l.id = s.lecture_id
         WHERE s.user_id = ? AND (s.short_summary LIKE ? OR s.detailed_summary LIKE ? OR s.revision_summary LIKE ?)
         LIMIT 25`,
      )
      .all(userId, like, like, like) as Array<Record<string, unknown>>;

    for (const r of sums) {
      results.push({
        id: String(r.id),
        type: 'summary',
        lectureId: String(r.lecture_id),
        lectureTitle: String(r.lecture_title),
        title: `Summary — ${String(r.lecture_title)}`,
        snippet: String(r.short_summary || r.detailed_summary).slice(0, 220),
        timestamp: String(r.created_at ?? ''),
      });
    }
  }

  if (sort === 'alpha') {
    results.sort((a, b) => a.title.localeCompare(b.title));
  } else {
    results.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }

  res.json({ results });
});

export default router;
