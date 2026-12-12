import type { RecruitmentList } from '@/hooks/queries/recruitment/useRecruitmentLists';
import { recruitmentSourceService, rejectionReasonService, stageTemplateService } from '../services/recruitmentConfig.service';
import type { NameBody, NameParams, NameRow, StageTemplate, StageTemplateBody, StageTemplateParams } from '../types/recruitmentConfig.types';

/** The Configuration lists: the name in the query keys and the API calls of each. */
export const sourceList: RecruitmentList<NameRow, NameBody, NameParams> = { name: 'sources', api: recruitmentSourceService };
export const rejectionReasonList: RecruitmentList<NameRow, NameBody, NameParams> = { name: 'rejection-reasons', api: rejectionReasonService };
export const stageTemplateList: RecruitmentList<StageTemplate, StageTemplateBody, StageTemplateParams> = { name: 'stage-templates', api: stageTemplateService };
