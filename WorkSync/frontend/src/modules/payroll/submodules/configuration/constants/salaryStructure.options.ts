import { KIND_OPTIONS } from './salaryComponent.options';
import type { PayType } from '../types/salaryStructure.types';

/** The Type filter above a structure's component list. */
export const KIND_FILTER_OPTIONS = [{ label: 'All types', value: '' }, ...KIND_OPTIONS];

export const PAY_TYPE_OPTIONS: { label: string; value: PayType }[] = [{ label: 'Monthly (paid from a yearly basic salary)', value: 'monthly' }, { label: 'Hourly (paid for hours worked)', value: 'hourly' }];
export const PAY_TYPE_LABEL: Record<PayType, string> = { monthly: 'Monthly', hourly: 'Hourly' };
