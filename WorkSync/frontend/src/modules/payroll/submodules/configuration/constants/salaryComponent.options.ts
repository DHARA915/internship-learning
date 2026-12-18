import type { SalaryComponentCalcType, SalaryComponentKind } from '../types/salaryComponent.types';

export const KIND_OPTIONS: { label: string; value: SalaryComponentKind }[] = [
  { label: 'Allowance', value: 'allowance' }, { label: 'Deduction', value: 'deduction' },
];
export const KIND_LABEL: Record<SalaryComponentKind, string> = { allowance: 'Allowance', deduction: 'Deduction' };
/** One tone per kind everywhere it shows: pay added is green, pay taken is red. */
export const KIND_TONE = { allowance: 'success', deduction: 'danger' } as const;
export const CALC_LABEL: Record<SalaryComponentCalcType, string> = { fixed: 'Fixed amount', percent_of_basic: '% of basic pay', percent_of_ctc: '% of monthly CTC' };
export const CALC_OPTIONS: { label: string; value: SalaryComponentCalcType }[] = (Object.keys(CALC_LABEL) as SalaryComponentCalcType[]).map((value) => ({ label: CALC_LABEL[value], value }));
/** An hourly structure has no CTC to take a share of. */
export const HOURLY_CALC_OPTIONS = CALC_OPTIONS.filter((option) => option.value !== 'percent_of_ctc');
