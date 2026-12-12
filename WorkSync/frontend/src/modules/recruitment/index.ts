// Public API of the recruitment module — import from '@/modules/recruitment' only.
export { recruitmentRoutes } from './recruitment.routes';
export { lookupApi, type LookupApi } from './shared/lookupApi';
export { openJobService } from './submodules/open-jobs/services/openJob.service';
export type { OpenJob, OpenJobBody, OpenJobPage, OpenJobParams } from './submodules/open-jobs/types/openJob.types';
