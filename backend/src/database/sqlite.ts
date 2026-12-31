import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';
import { env } from '../config/env';
import { logger } from '../utils/logger';

let dbInstance: Database.Database | null = null;

export function getDatabase(dbPath: string = env.databasePath): Database.Database {
  if (dbInstance) return dbInstance;

  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  dbInstance = new Database(dbPath);
  dbInstance.pragma('journal_mode = WAL');
  dbInstance.pragma('foreign_keys = ON');
  initializeSchema(dbInstance);
  logger.info('SQLite database initialized', { dbPath });
  return dbInstance;
}

export function closeDatabase(): void {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

function initializeSchema(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      preferred_language TEXT DEFAULT 'en',
      accessibility_prefs TEXT DEFAULT '{}',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS courses (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      code TEXT DEFAULT '',
      color_hex TEXT DEFAULT '#177B86',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS lectures (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      course_id TEXT,
      title TEXT NOT NULL,
      subject TEXT DEFAULT '',
      lecturer_name TEXT DEFAULT '',
      description TEXT DEFAULT '',
      lecture_date TEXT NOT NULL,
      duration_seconds INTEGER DEFAULT 0,
      status TEXT DEFAULT 'draft',
      summary TEXT DEFAULT '',
      tags TEXT DEFAULT '[]',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS captures (
      id TEXT PRIMARY KEY,
      lecture_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('board_photo', 'audio')),
      file_path TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      offset_seconds INTEGER DEFAULT 0,
      ocr_text TEXT DEFAULT '',
      processing_status TEXT DEFAULT 'queued',
      error_message TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (lecture_id) REFERENCES lectures(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transcript_segments (
      id TEXT PRIMARY KEY,
      lecture_id TEXT NOT NULL,
      capture_id TEXT,
      user_id TEXT NOT NULL,
      speaker_label TEXT DEFAULT 'Lecturer',
      start_ms INTEGER NOT NULL,
      end_ms INTEGER NOT NULL,
      text TEXT NOT NULL,
      confidence REAL DEFAULT 1.0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (lecture_id) REFERENCES lectures(id) ON DELETE CASCADE,
      FOREIGN KEY (capture_id) REFERENCES captures(id) ON DELETE SET NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS structured_notes (
      id TEXT PRIMARY KEY,
      lecture_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      version INTEGER DEFAULT 1,
      title TEXT NOT NULL,
      content_markdown TEXT NOT NULL,
      key_concepts TEXT DEFAULT '[]',
      action_items TEXT DEFAULT '[]',
      is_edited INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (lecture_id) REFERENCES lectures(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS share_links (
      id TEXT PRIMARY KEY,
      lecture_id TEXT NOT NULL,
      created_by TEXT NOT NULL,
      token TEXT UNIQUE NOT NULL,
      permission TEXT DEFAULT 'view',
      expires_at TEXT,
      is_revoked INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (lecture_id) REFERENCES lectures(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT UNIQUE NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS lecture_summaries (
      id TEXT PRIMARY KEY,
      lecture_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      short_summary TEXT DEFAULT '',
      detailed_summary TEXT DEFAULT '',
      topic_wise TEXT DEFAULT '[]',
      important_points TEXT DEFAULT '[]',
      revision_summary TEXT DEFAULT '',
      key_takeaways TEXT DEFAULT '[]',
      is_ai_generated INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (lecture_id) REFERENCES lectures(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS definitions (
      id TEXT PRIMARY KEY,
      lecture_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      term TEXT NOT NULL,
      definition TEXT NOT NULL,
      category TEXT DEFAULT 'concept',
      is_bookmarked INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (lecture_id) REFERENCES lectures(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_lectures_user_date ON lectures(user_id, lecture_date DESC);
    CREATE INDEX IF NOT EXISTS idx_captures_lecture ON captures(lecture_id);
    CREATE INDEX IF NOT EXISTS idx_segments_lecture_start ON transcript_segments(lecture_id, start_ms);
    CREATE INDEX IF NOT EXISTS idx_share_links_token ON share_links(token);
    CREATE INDEX IF NOT EXISTS idx_reset_tokens_hash ON password_reset_tokens(token_hash);
    CREATE INDEX IF NOT EXISTS idx_definitions_user ON definitions(user_id, is_bookmarked);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
  `);
}
