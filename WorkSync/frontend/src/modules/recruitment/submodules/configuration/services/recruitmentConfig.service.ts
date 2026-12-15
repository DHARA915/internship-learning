import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { lookupApi } from '../../../shared/lookupApi';
import type { NameBody, NameParams, NameRow, StageTemplate, StageTemplateBody, StageTemplateParams } from '../types/recruitmentConfig.types';

/** Recruitment → Configuration. */
export const recruitmentSourceService = lookupApi<NameRow, NameBody, NameParams>(endpoints.recruitment.sources);
export const rejectionReasonService = lookupApi<NameRow, NameBody, NameParams>(endpoints.recruitment.rejectionReasons);
export const stageTemplateService = {
  ...lookupApi<StageTemplate, StageTemplateBody, StageTemplateParams>(endpoints.recruitment.stageTemplates),
  /** Drags the stage templates into a new order. */
  async reorder(stageIds: number[]): Promise<StageTemplate[]> {
    return (await httpClient.put<StageTemplate[]>(endpoints.recruitment.stageTemplatesReorder, { stage_ids: stageIds })).data;
  },
};
