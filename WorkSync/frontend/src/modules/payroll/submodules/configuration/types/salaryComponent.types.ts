export type SalaryComponentKind = 'allowance' | 'deduction';
export type SalaryComponentCalcType = 'fixed' | 'percent_of_basic';

/** One allowance or deduction (Payroll → Configuration). */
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

/** What still refers to a component ("2 salary structures"). */
export interface SalaryComponentUse { count: number; label: string }
export type SalaryComponentDetail = SalaryComponent & { used_in: SalaryComponentUse[] };

export interface SalaryComponentParams { kind?: SalaryComponentKind; search?: string; active?: 'true' | 'false' }

export interface SalaryComponentBody {
  name: string;
  kind: SalaryComponentKind;
  calc_type: SalaryComponentCalcType;
  value: number;
  description: string | null;
  /** Left out, a new one is active and an edit keeps the status. */
  is_active?: boolean;
}
