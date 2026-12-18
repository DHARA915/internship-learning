export const SALARY_COMPONENT_KINDS = ['allowance', 'deduction', 'employer_contribution'] as const;
export type SalaryComponentKind = (typeof SALARY_COMPONENT_KINDS)[number];

export const SALARY_COMPONENT_CALC_TYPES = ['fixed', 'percent_of_basic', 'percent_of_ctc'] as const;
export type SalaryComponentCalcType = (typeof SALARY_COMPONENT_CALC_TYPES)[number];

/** One allowance, deduction or employer contribution, as listed and shown in the details window. */
export interface SalaryComponent {
  id: number;
  name: string;
  kind: SalaryComponentKind;
  calc_type: SalaryComponentCalcType;
  value: number;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** What still refers to a component ("2 salary structures"), for the message that refuses a delete. */
export interface SalaryComponentUsage { count: number; label: string }
