// Public API of the recruitment module — import from '@/modules/recruitment' only.
export { recruitmentRoutes } from './recruitment.routes';
export { lookupApi, type LookupApi } from './shared/lookupApi';
export { openJobService } from './submodules/open-jobs/services/openJob.service';
export type { OpenJob, OpenJobBody, OpenJobPage, OpenJobParams } from './submodules/open-jobs/types/openJob.types';
export { recruitmentService } from './submodules/recruitments/services/recruitment.service';
export type {
  Recruitment, RecruitmentCreateBody, RecruitmentPage, RecruitmentParams, RecruitmentStage, RecruitmentStageBody, RecruitmentUpdateBody,
} from './submodules/recruitments/types/recruitment.types';
