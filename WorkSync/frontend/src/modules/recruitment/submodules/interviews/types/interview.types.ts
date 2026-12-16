export const INTERVIEW_MODES = ['in_person', 'phone', 'video'] as const;
export type InterviewMode = (typeof INTERVIEW_MODES)[number];

export const INTERVIEW_STATUSES = ['scheduled', 'completed', 'cancelled'] as const;
export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number];

/**
 * Recruitment → Interviews: a scheduled interview for a candidate, with its panel. HR schedules, reschedules and deletes; only a member of the
 * panel gives rating/feedback (HR just reads it). The server says what the viewer may do on each row in `can`.
 */
export interface Interview {
  id: number;
  candidate_id: number;
  candidate_name: string;
  candidate_email: string;
  recruitment_title: string;
  scheduled_at: string;
  ends_at: string;
  mode: InterviewMode;
  location: string | null;
  status: InterviewStatus;
  rating: number | null;
  feedback: string | null;
  panelist_ids: number[];
  panelist_names: string | null;
  created_at: string;
  can: { edit: boolean; feedback: boolean; delete: boolean };
}

export interface InterviewPage { data: Interview[]; total: number; page: number; per_page: number }

export interface InterviewParams { candidate_id?: number; status?: InterviewStatus; page: number; per_page: number }

export interface InterviewCreateInput { candidate_id: number; scheduled_at: string; ends_at: string; mode: InterviewMode; location: string | null; panelist_ids: number[] }

export interface InterviewUpdateInput extends Omit<InterviewCreateInput, 'candidate_id'> { status: 'scheduled' | 'cancelled' | 'completed' }

/** Who already has a scheduled interview overlapping a chosen time: a panel member, or the candidate. */
export interface InterviewBusy { kind: 'panelist' | 'candidate'; employee_id: number | null; employee_name: string | null; candidate_name: string; scheduled_at: string; ends_at: string }

export interface InterviewAvailabilityParams { scheduled_at: string; ends_at: string; panelist_ids: string; candidate_id?: number; exclude_id?: number }

export interface InterviewFeedbackInput { status: 'scheduled' | 'completed'; rating: number | null; feedback: string | null }
