// Public API of the recruitment module — import from '@/modules/recruitment' only.
export { recruitmentRoutes } from './recruitment.routes';
export { lookupApi, type LookupApi } from './shared/lookupApi';
export { openJobService } from './submodules/open-jobs/services/openJob.service';
export type { OpenJob, OpenJobBody, OpenJobPage, OpenJobParams } from './submodules/open-jobs/types/openJob.types';
export { recruitmentService } from './submodules/recruitments/services/recruitment.service';
export type {
  Recruitment, RecruitmentCreateBody, RecruitmentFormOptions, RecruitmentPage, RecruitmentParams, RecruitmentStage, RecruitmentStageBody, RecruitmentUpdateBody, StageManagerCandidate,
} from './submodules/recruitments/types/recruitment.types';
export { candidateService } from './submodules/candidates/services/candidate.service';
export type {
  Candidate, CandidateFilterOptions, CandidateInput, CandidateNote, CandidatePage, CandidateParams, CandidateSkillZone, CandidateStatus,
} from './submodules/candidates/types/candidate.types';
export { sourceList, rejectionReasonList, stageTemplateList } from './submodules/configuration/constants/configLists';
export type { StageTemplate } from './submodules/configuration/types/recruitmentConfig.types';
export { StageTemplateFormDialog } from './submodules/configuration/components/StageTemplateFormDialog';
export { pipelineService } from './submodules/pipeline/services/pipeline.service';
export type { MoveCandidateBody, PipelineBoard, PipelineRecruitment, RejectCandidateBody } from './submodules/pipeline/types/pipeline.types';
export { skillZoneList } from './submodules/skill-zone/constants/skillZoneList';
export { interviewService } from './submodules/interviews/services/interview.service';
export type {
  Interview, InterviewAvailabilityParams, InterviewBusy, InterviewCreateInput, InterviewFeedbackInput, InterviewMode, InterviewPage, InterviewParams, InterviewStatus, InterviewUpdateInput,
} from './submodules/interviews/types/interview.types';
export { NameFormDialog } from './shared/NameFormDialog';
export type { NameRow } from './shared/lookup.types';
export { recruitmentDashboardService } from './submodules/dashboard/services/dashboard.service';
export type { RecentHire, RecruitmentDashboard, UpcomingInterview } from './submodules/dashboard/types/dashboard.types';
