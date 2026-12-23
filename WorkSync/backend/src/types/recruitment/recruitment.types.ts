/** Recruitment → Configuration: where candidates come from. */
export interface RecruitmentSource { id: number; name: string; is_active: boolean; created_at: string }

/** Recruitment → Configuration: why a candidate was rejected. */
export interface RejectionReason { id: number; name: string; is_active: boolean; created_at: string }

/** Recruitment → Skill Zone: a pool of candidates kept for later roles. */
export interface SkillZone { id: number; name: string; description: string | null; is_active: boolean; created_at: string }

export const STAGE_TYPES = ['initial', 'test', 'interview', 'offer', 'hired', 'cancelled'] as const;
export type StageType = (typeof STAGE_TYPES)[number];

/** Recruitment → Configuration: a standard stage new recruitments start from. */
export interface StageTemplate { id: number; name: string; stage_type: StageType; sequence: number; created_at: string }

/** What still uses a row, for the "in use" message: `{ count: 3, label: 'candidates' }`. */
export interface UsageCount { count: number; label: string }

export const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'contract', 'intern'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const OPEN_JOB_STATUSES = ['draft', 'open', 'closed'] as const;
export type OpenJobStatus = (typeof OPEN_JOB_STATUSES)[number];

/** Recruitment → Open Jobs: a vacancy, before a recruitment (hiring drive) is opened for it. Published only while `status` is `open`. */
export interface OpenJob {
  id: number;
  title: string;
  code: string;
  department_id: number | null;
  department_name: string | null;
  job_position_id: number | null;
  job_position_name: string | null;
  vacancies: number;
  employment_type: EmploymentType;
  location: string | null;
  experience_min: number | null;
  experience_max: number | null;
  salary_min: number | null;
  salary_max: number | null;
  description: string | null;
  requirements: string | null;
  closing_date: string | null;
  status: OpenJobStatus;
  is_published: boolean;
  published_at: string | null;
  created_at: string;
}

export const RECRUITMENT_STATUSES = ['open', 'closed'] as const;
export type RecruitmentStatus = (typeof RECRUITMENT_STATUSES)[number];

/** Recruitment → Recruitments: a hiring drive opened for one Open Job, with its own dates and stages (vacancies come from the job, there is only one recruitment per job). */
export interface Recruitment {
  id: number;
  open_job_id: number;
  open_job_title: string;
  open_job_is_published: boolean;
  open_job_vacancies: number;
  open_job_closing_date: string | null;
  open_job_status: OpenJobStatus;
  title: string;
  description: string | null;
  start_date: string | null;
  status: RecruitmentStatus;
  closed_at: string | null;
  manager_ids: number[];
  stage_count: number;
  created_at: string;
}

/** Recruitment → Recruitments: one pipeline stage, with the employees who manage it. */
export interface RecruitmentStage {
  id: number;
  recruitment_id: number;
  name: string;
  stage_type: StageType;
  sequence: number;
  manager_ids: number[];
  created_at: string;
}

export const CANDIDATE_STATUSES = ['applied', 'in_progress', 'hired', 'rejected', 'withdrawn'] as const;
export type CandidateStatus = (typeof CANDIDATE_STATUSES)[number];
export const CANDIDATE_GENDERS = ['Male', 'Female', 'Other'] as const;
export type CandidateGender = (typeof CANDIDATE_GENDERS)[number];

/** Recruitment → Candidates: a person who applied for one recruitment. Its stage is set automatically (the recruitment's initial stage) and moves only on the Pipeline board (Step 6). */
export interface Candidate {
  id: number;
  recruitment_id: number;
  recruitment_title: string;
  open_job_title: string;
  stage_id: number;
  stage_name: string;
  name: string;
  email: string;
  phone: string;
  source_id: number | null;
  source_name: string | null;
  resume_url: string;
  cover_note: string | null;
  gender: CandidateGender;
  dob: string;
  portfolio_url: string | null;
  address: string;
  city: string;
  state: string;
  country: string;
  zip: string;
  referred_by: number | null;
  referred_by_name: string | null;
  status: CandidateStatus;
  rejection_reason_id: number | null;
  rejection_reason_name: string | null;
  hired_at: string | null;
  created_at: string;
  /** `public` = applied on the careers page (the applicant's own data, read-only for HR); `manual` = added by HR, editable only by who added it. */
  applied_via: 'public' | 'manual';
  /** The referral a careers applicant typed (HR picks an employee in `referred_by` instead). */
  referral_name: string | null;
  created_by: number | null;
}

/** A candidate as the API returns it: `can.edit` says whether the signed-in person may change the details (not the stage, notes or skill zones). */
/** The stage a candidate would go to with "Move to next step" (null when there is none, or the candidate's process is finished). */
export interface NextStage { id: number; name: string; stage_type: string }
/** `can.reject` / `can.withdraw`: the viewer works this candidate's stage (or its recruitment) and may close the candidacy; `reject_stage_id` is the "Cancelled" stage a rejection moves them into (null when the pipeline has none: they are rejected in the stage they are in). */
export type CandidateView = Candidate & { can: { edit: boolean; move_next: boolean; reject: boolean; withdraw: boolean }; next_stage: NextStage | null; reject_stage_id: number | null };

/** Recruitment → Candidates: a note HR kept on a candidate. */
export interface CandidateNote {
  id: number;
  candidate_id: number;
  description: string;
  created_by: number | null;
  created_by_name: string | null;
  created_at: string;
}

/** Recruitment → Candidates / Skill Zone: a candidate kept in a pool for later roles. */
export interface CandidateSkillZone {
  id: number;
  candidate_id: number;
  skill_zone_id: number;
  skill_zone_name: string;
  reason: string | null;
  added_by: number | null;
  added_by_name: string | null;
  added_on: string;
}

/** Recruitment → Open Recruitments: one opening shown on the public careers page (open + published only). */
export interface PublicOpening {
  id: number;
  title: string;
  description: string | null;
  open_job_title: string;
  department_id: number | null;
  department_name: string | null;
  job_position_id: number | null;
  job_position_name: string | null;
  vacancies: number;
  employment_type: EmploymentType;
  location: string | null;
  experience_min: number | null;
  experience_max: number | null;
  salary_min: number | null;
  salary_max: number | null;
  requirements: string | null;
  closing_date: string | null;
  /** When the recruitment was opened — "Posted X ago" on the careers page. */
  created_at: string;
}

export const INTERVIEW_MODES = ['in_person', 'phone', 'video'] as const;
export type InterviewMode = (typeof INTERVIEW_MODES)[number];

export const INTERVIEW_STATUSES = ['scheduled', 'completed', 'cancelled'] as const;
export type InterviewStatus = (typeof INTERVIEW_STATUSES)[number];

/**
 * Recruitment → Interviews: a scheduled interview for a candidate, with its panel. "own" (any employee asked to take it) sees and can only add
 * their rating/feedback and mark it done; scheduling, rescheduling, the panel and deleting are HR only.
 */
export interface InterviewRow {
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
  /** Each panel member by name, so the feedback can say who has given theirs. */
  panelists: InterviewPanelist[];
  /** What each panel member wrote; a panel member is only sent their own (`withCan`), HR with company-wide scope all of them. */
  feedbacks: InterviewFeedback[];
  created_at: string;
}

export interface InterviewPanelist { employee_id: number; employee_name: string }

/** One panel member's own rating and feedback on an interview. */
export interface InterviewFeedback { employee_id: number; employee_name: string; rating: number | null; feedback: string | null; updated_at: string }

/** Someone (a panel member, or the candidate) who already has a scheduled interview overlapping the time being chosen. */
export interface InterviewClash {
  interview_id: number;
  kind: 'panelist' | 'candidate';
  employee_id: number | null;
  employee_name: string | null;
  candidate_name: string;
  scheduled_at: Date;
  ends_at: Date;
}

/** An interview as the API returns it: `can` is what the signed-in person may do with this row (the server decides). */
export type Interview = InterviewRow & {
  /** How many panel members have given feedback (everyone sees the count, only HR the words). */
  feedback_count: number;
  /** The signed-in panel member's own feedback, to edit it. */
  my_feedback: { rating: number | null; feedback: string | null } | null;
  can: { edit: boolean; cancel: boolean; feedback: boolean; delete: boolean; see_all_feedback: boolean };
};

/** Recruitment → Dashboard: open jobs, applications, hires, the funnel (candidates by current stage type) and interviews. Company-wide (HR only). */
export interface RecruitmentDashboard {
  today: string;
  open_jobs: { open: number; draft: number; closed: number; published: number };
  applications: { total: number; this_month: number };
  hires: { total: number; this_month: number };
  funnel: { stage_type: StageType; count: number }[];
  interviews_upcoming: number;
  year: { year: number; applications_by_month: { month: number; count: number }[] };
  upcoming_interviews: { id: number; candidate_name: string; recruitment_title: string; scheduled_at: string; mode: InterviewMode }[];
  recent_hires: { id: number; name: string; recruitment_title: string; hired_at: string }[];
}
