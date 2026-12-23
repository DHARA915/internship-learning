export const CANDIDATE_STATUSES = ['applied', 'in_progress', 'hired', 'rejected', 'withdrawn'] as const;
export type CandidateStatus = (typeof CANDIDATE_STATUSES)[number];
export const CANDIDATE_GENDERS = ['Male', 'Female', 'Other'] as const;
export type CandidateGender = (typeof CANDIDATE_GENDERS)[number];
export type CandidateAppliedVia = 'public' | 'manual';

/** Recruitment → Candidates: a person who applied for one recruitment. The stage is set automatically (the recruitment's initial stage); it moves only on the Pipeline board (Step 6). */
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
  /** `public` = applied on the careers page (the applicant's own data, read-only for HR); `manual` = added by HR. */
  applied_via: CandidateAppliedVia;
  /** The referral a careers applicant typed (HR picks an employee in `referred_by` instead). */
  referral_name: string | null;
  created_by: number | null;
  /** Whether the signed-in person may change the details (the server decides: only a candidate they added by hand). The stage, notes and skill zones are not covered. */
  /** The stage "Move to next step" sends them to (the next one by order, never Cancelled); null when finished or on the last stage. */
  next_stage: { id: number; name: string; stage_type: string } | null;
  /** `reject` / `withdraw`: the viewer works this candidate's stage (or recruitment) and may close the candidacy; `reject_stage_id` is the Cancelled stage a rejection moves them to (null when the pipeline has none: they are rejected where they are). */
  can: { edit: boolean; move_next: boolean; reject: boolean; withdraw: boolean };
  reject_stage_id: number | null;
}

export interface CandidatePage { data: Candidate[]; total: number; page: number; per_page: number }

export interface CandidateParams {
  search?: string; recruitment_id?: string; status?: CandidateStatus; source_id?: string; applied_via?: CandidateAppliedVia; active?: 'true'; page: number; per_page: number;
}

/** What the Candidates filter offers: the recruitments and sources of the viewer's own candidates. */
export interface CandidateFilterOptions { recruitments: { id: number; title: string }[]; sources: { id: number; name: string }[] }

export interface CandidateInput {
  recruitment_id?: number; name: string; email: string; phone: string; source_id: number; cover_note: string | null;
  gender: CandidateGender; dob: string; portfolio_url: string | null;
  address: string; city: string; state: string; country: string; zip: string; referred_by: number | null;
  status?: CandidateStatus; rejection_reason_id?: number | null;
}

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
