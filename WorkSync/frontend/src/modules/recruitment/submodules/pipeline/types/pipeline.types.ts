import type { Candidate } from '../../candidates/types/candidate.types';
import type { Recruitment, RecruitmentStage } from '../../recruitments/types/recruitment.types';

/** Recruitment → Pipeline board: a recruitment's stages (columns) and candidates (cards), for dragging between them. */
export interface PipelineBoard {
  recruitment: Recruitment;
  stages: RecruitmentStage[];
  candidates: Candidate[];
}

export interface MoveCandidateBody { stage_id: number; rejection_reason_id?: number }

/** One entry of the Pipeline board's recruitment picker. */
export interface PipelineRecruitment { id: number; title: string; open_job_title: string }
