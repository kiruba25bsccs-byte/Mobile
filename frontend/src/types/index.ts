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
  lecture_date: string;
  duration_seconds: number;
  status: 'draft' | 'processing' | 'ready' | 'failed';
  summary: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
  };
}
