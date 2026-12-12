import { endpoints } from '@/services/http/endpoints';
import { lookupApi } from '../../../shared/lookupApi';
import type { NameBody, NameParams, NameRow, StageTemplate, StageTemplateBody, StageTemplateParams } from '../types/recruitmentConfig.types';

/** Recruitment → Configuration. */
export const recruitmentSourceService = lookupApi<NameRow, NameBody, NameParams>(endpoints.recruitment.sources);
export const rejectionReasonService = lookupApi<NameRow, NameBody, NameParams>(endpoints.recruitment.rejectionReasons);
export const stageTemplateService = lookupApi<StageTemplate, StageTemplateBody, StageTemplateParams>(endpoints.recruitment.stageTemplates);
