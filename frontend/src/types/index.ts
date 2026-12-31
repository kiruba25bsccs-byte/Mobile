export interface User {
  id: string;
  email: string;
  displayName: string;
  preferredLanguage?: string;
}

export interface Lecture {
  id: string;
  user_id: string;
  course_id: string | null;
  title: string;
  subject: string;
  lecturer_name: string;
  description: string;
  lecture_date: string;
  duration_seconds: number;
  status: 'draft' | 'processing' | 'ready' | 'failed';
  summary: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface Capture {
  id: string;
  lecture_id: string;
  user_id: string;
  type: 'board_photo' | 'audio';
  file_path: string;
  mime_type: string;
  offset_seconds: number;
  ocr_text: string;
  processing_status: 'queued' | 'processing' | 'completed' | 'failed';
  error_message: string;
  created_at: string;
}

export interface TranscriptSegment {
  id: string;
  lecture_id: string;
  capture_id: string | null;
  user_id: string;
  speaker_label: string;
  start_ms: number;
  end_ms: number;
  text: string;
  confidence: number;
  created_at: string;
}

export interface StructuredNote {
  id: string;
  lecture_id: string;
  user_id: string;
  version: number;
  title: string;
  content_markdown: string;
  key_concepts: Array<{ term: string; definition: string }>;
  action_items: string[];
  is_edited: number;
  created_at: string;
}

export interface LectureSummary {
  id: string;
  lecture_id: string;
  short_summary: string;
  detailed_summary: string;
  topic_wise: string[];
  important_points: string[];
  revision_summary: string;
  key_takeaways: string[];
  is_ai_generated: boolean;
  created_at: string;
}

export interface DefinitionItem {
  id: string;
  lecture_id: string;
  lecture_title?: string;
  term: string;
  definition: string;
  category: 'definition' | 'terminology' | 'formula' | 'concept' | 'vocabulary';
  is_bookmarked: boolean;
  created_at: string;
  updated_at: string;
}

export interface SearchResult {
  id: string;
  type: 'lecture' | 'transcript' | 'note' | 'definition' | 'summary';
  lectureId: string;
  lectureTitle: string;
  title: string;
  snippet: string;
  timestamp: string;
}

export interface ShareLink {
  id: string;
  lecture_id: string;
  lecture_title?: string;
  token: string;
  permission: string;
  expires_at: string | null;
  is_revoked: boolean;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
  };
}

export interface DashboardData {
  profile: User;
  stats: {
    totalLectures: number;
    totalNotes: number;
    savedDefinitions: number;
  };
  recentLectures: Lecture[];
  recentSummaries: Array<{
    id: string;
    title: string;
    summary: string;
    lecture_date: string;
  }>;
  recentActivity: Array<{
    type: 'lecture' | 'note';
    id: string;
    label: string;
    timestamp: string;
  }>;
}
