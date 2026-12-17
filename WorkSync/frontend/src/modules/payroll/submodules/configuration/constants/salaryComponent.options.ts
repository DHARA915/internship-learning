import type { SalaryComponentCalcType, SalaryComponentKind } from '../types/salaryComponent.types';

export const KIND_OPTIONS: { label: string; value: SalaryComponentKind }[] = [{ label: 'Allowance', value: 'allowance' }, { label: 'Deduction', value: 'deduction' }];
export const CALC_OPTIONS: { label: string; value: SalaryComponentCalcType }[] = [{ label: 'Fixed amount', value: 'fixed' }, { label: '% of basic pay', value: 'percent_of_basic' }];

/** The basic pay the form's example uses. */
export const SAMPLE_BASIC = 6500;
