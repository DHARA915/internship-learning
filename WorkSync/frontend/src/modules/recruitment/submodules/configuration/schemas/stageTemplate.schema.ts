import { z } from 'zod';
import { STAGE_TYPE_LABEL } from '../constants/stageTypes';
import type { StageType } from '../types/recruitmentConfig.types';

const STAGE_TYPE_VALUES = Object.keys(STAGE_TYPE_LABEL) as [StageType, ...StageType[]];

/** Stage Templates: name and stage type. Order is managed by dragging rows in the list, not a field here. */
export const stageTemplateSchema = z.object({
  name: z.string().trim().min(1, 'Stage Name is required').max(100, 'Stage Name must be 100 characters or fewer'),
  stage_type: z.enum(STAGE_TYPE_VALUES, { message: 'Stage Type is required' }),
});
export type StageTemplateValues = z.infer<typeof stageTemplateSchema>;
