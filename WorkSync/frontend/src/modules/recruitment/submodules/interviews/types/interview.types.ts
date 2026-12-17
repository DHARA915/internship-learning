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
  panelist_ids: number[];
  panelist_names: string | null;
  panelists: InterviewPanelist[];
  /** What each panel member wrote: HR sees everyone's, a panel member only their own. */
  feedbacks: InterviewFeedback[];
  /** How many panel members have given feedback (the count is shown to everyone, the words only as `feedbacks` allows). */
  feedback_count: number;
  /** The signed-in panel member's own feedback, to edit it. */
  my_feedback: { rating: number | null; feedback: string | null } | null;
  created_at: string;
  can: { edit: boolean; cancel: boolean; feedback: boolean; delete: boolean; see_all_feedback: boolean };
}

export interface InterviewPanelist { employee_id: number; employee_name: string }

/** One panel member's own rating and feedback on an interview. */
export interface InterviewFeedback { employee_id: number; employee_name: string; rating: number | null; feedback: string | null; updated_at: string }

export interface InterviewPage { data: Interview[]; total: number; page: number; per_page: number }

export interface InterviewParams { candidate_id?: number; status?: InterviewStatus; page: number; per_page: number }

export interface InterviewCreateInput { candidate_id: number; scheduled_at: string; ends_at: string; mode: InterviewMode; location: string | null; panelist_ids: number[] }

/** A reschedule changes the time and panel only: the status is never sent (it follows the feedback, or the Cancel action). */
export type InterviewUpdateInput = Omit<InterviewCreateInput, 'candidate_id'>;

/** Who already has a scheduled interview overlapping a chosen time: a panel member, or the candidate. */
export interface InterviewBusy { kind: 'panelist' | 'candidate'; employee_id: number | null; employee_name: string | null; candidate_name: string; scheduled_at: string; ends_at: string }

export interface InterviewAvailabilityParams { scheduled_at: string; ends_at: string; panelist_ids: string; candidate_id?: number; exclude_id?: number }

export interface InterviewFeedbackInput { rating: number; feedback: string | null }
