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
