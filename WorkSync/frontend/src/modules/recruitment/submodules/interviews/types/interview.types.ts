export const INTERVIEW_MODES = ['in_person', 'phone', 'video'] as const;
export type InterviewMode = (typeof INTERVIEW_MODES)[number];

export const INTERVIEW_STATUSES = ['scheduled', 'completed', 'cancelled'] as const;
export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number];

/**
 * Recruitment → Interviews: a scheduled interview for a candidate, with its panel. "own" (any employee on the panel) sees and can only add
 * their rating/feedback and mark it done; scheduling, rescheduling, the panel and deleting are HR only.
 */
export interface Interview {
  id: number;
  candidate_id: number;
  candidate_name: string;
  candidate_email: string;
  recruitment_title: string;
  scheduled_at: string;
  mode: InterviewMode;
  location: string | null;
  status: InterviewStatus;
  rating: number | null;
  feedback: string | null;
  panelist_ids: number[];
  panelist_names: string | null;
  created_at: string;
}

export interface InterviewPage { data: Interview[]; total: number; page: number; per_page: number }

export interface InterviewParams { candidate_id?: number; status?: InterviewStatus; page: number; per_page: number }

export interface InterviewCreateInput { candidate_id: number; scheduled_at: string; mode: InterviewMode; location: string | null; panelist_ids: number[] }

export interface InterviewUpdateInput extends Omit<InterviewCreateInput, 'candidate_id'> { status: InterviewStatus; rating: number | null; feedback: string | null }

export interface InterviewFeedbackInput { status: 'scheduled' | 'completed'; rating: number | null; feedback: string | null }
