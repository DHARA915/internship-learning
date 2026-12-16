import type { StageType } from '../../configuration/types/recruitmentConfig.types';

export type RecruitmentStatus = 'open' | 'closed';

/** Recruitment → Recruitments: a hiring drive opened for one Open Job, with its own dates and stages (vacancies come from the job, there is only one recruitment per job). */
export interface Recruitment {
  id: number;
  open_job_id: number;
  open_job_title: string;
  open_job_is_published: boolean;
  open_job_vacancies: number;
  open_job_closing_date: string | null;
  open_job_status: 'draft' | 'open' | 'closed';
  title: string;
  description: string | null;
  start_date: string | null;
  status: RecruitmentStatus;
  closed_at: string | null;
  manager_ids: number[];
  stage_count: number;
  created_at: string;
}

export interface RecruitmentPage { data: Recruitment[]; total: number; page: number; per_page: number }

export interface RecruitmentParams {
  search?: string; status?: RecruitmentStatus; open_job_id?: string; /** `yes`: only recruitments whose job is published (the Recruitments tab). */ published?: 'yes'; page: number; per_page: number;
}

/** A stage as the Open / Update Recruitment form sends it: its place in the list is its order; `id` is set for a stage the recruitment already has. */
export interface RecruitmentStageDraftBody { id?: number; name: string; stage_type: StageType; manager_ids: number[] }

export interface RecruitmentCreateBody {
  open_job_id: number; title: string; description: string | null; start_date: string | null; manager_ids: number[]; stages?: RecruitmentStageDraftBody[];
}

export interface RecruitmentUpdateBody {
  title: string; description: string | null; start_date: string | null; manager_ids: number[]; stages?: RecruitmentStageDraftBody[];
}

/** What the Open Recruitment form offers: the open jobs still without a recruitment, and the Stage Templates its pipeline starts from. */
export interface RecruitmentFormOptions {
  jobs: { id: number; title: string; vacancies: number; closing_date: string | null; is_published: boolean }[];
  stage_templates: { name: string; stage_type: StageType }[];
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

export interface RecruitmentStageBody { name: string; stage_type: StageType; sequence?: number; manager_ids: number[] }

/** An employee who actually holds Recruitment Pipeline access — who the Stage Managers field may offer. */
export interface StageManagerCandidate { id: number; name: string; badge_id: string | null; photo_url: string | null; department_id: number | null }
