import type { Candidate } from '../../candidates/types/candidate.types';
import type { Recruitment, RecruitmentStage } from '../../recruitments/types/recruitment.types';

/** Recruitment → Pipeline board: a recruitment's stages (columns) and candidates (cards), for dragging between them. */
export interface PipelineBoard {
  recruitment: Recruitment;
  /** The columns the viewer works: every stage for HR or a recruitment manager, only the stages they manage for a stage manager. */
  stages: RecruitmentStage[];
  /** Every stage of the pipeline: where a candidate can be handed on to, or rejected into. */
  all_stages: RecruitmentStage[];
  candidates: Candidate[];
}

export interface MoveCandidateBody { stage_id: number; rejection_reason_id?: number }

/** One entry of the Pipeline board's recruitment picker. */
export interface PipelineRecruitment { id: number; title: string; open_job_title: string }
