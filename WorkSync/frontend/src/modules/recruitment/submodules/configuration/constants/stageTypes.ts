import type { Option } from '@/components/common/form-field/fields/Types';
import type { StageType } from '../types/recruitmentConfig.types';

export const STAGE_TYPE_LABEL: Record<StageType, string> = {
  initial: 'Initial', test: 'Test', interview: 'Interview', offer: 'Offer', hired: 'Hired', cancelled: 'Cancelled',
};
export const STAGE_TYPE_OPTIONS: Option[] = (Object.keys(STAGE_TYPE_LABEL) as StageType[]).map((stageType) => ({ value: stageType, label: STAGE_TYPE_LABEL[stageType] }));
