import type { SalaryComponentCalcType, SalaryComponentKind } from './salaryComponent.types';

export type PayType = 'monthly' | 'hourly';

/** A structure as listed: how many allowances and deductions it has. */
export interface SalaryStructure {
  id: number;
  name: string;
  description: string | null;
  pay_type: PayType;
  is_active: boolean;
  /** How many contracts use it. */
  contract_count: number;
  component_count: number;
  allowance_count: number;
  deduction_count: number;
  created_at: string;
  updated_at: string;
}

/** One component of a structure with its own rule (the payslip applies it to the contract wage). */
export interface SalaryStructureLine {
  component_id: number;
  name: string;
  kind: SalaryComponentKind;
  calc_type: SalaryComponentCalcType;
  value: number;
  component_active: boolean;
}

export interface SalaryStructureDetail extends Omit<SalaryStructure, 'contract_count' | 'component_count' | 'allowance_count' | 'deduction_count'> {
  lines: SalaryStructureLine[];
  used_in: { count: number; label: string }[];
}

/** A structure a contract can choose. */
export interface SalaryStructureOption { id: number; name: string; is_active: boolean; pay_type: PayType }

export interface SalaryStructureParams { search?: string; active?: 'true' | 'false' }

export interface SalaryStructureBody {
  name: string;
  description: string | null;
  pay_type: PayType;
  is_active: boolean;
  component_ids: number[];
}

/** One row of a monthly pay split: what is paid (earning), or taken from the employee (deduction). */
export interface CtcBreakupLine { kind: 'earning' | 'deduction'; source: 'basic' | 'component'; name: string; rule_text: string; amount: number }
/** What the company pays on top of the gross (employer PF, gratuity); only when the contract's flag is on. */
export interface EmployerLine { name: string; rule_text: string; amount: number }
/**
 * The pay worked out from a yearly basic salary. `monthly_ctc` = gross + the company's PF and gratuity; `annual_ctc` is the annualised CTC (monthly CTC × 12, a rate);
 * `contract_total` = monthly CTC × the contract's months (null while it has no end date). `net` is take-home. `problem` stops a save, `warning` is only worth a look.
 */
export interface CtcBreakup {
  basic: number; allowances: number; deductions: number; gross: number; net: number; lines: CtcBreakupLine[];
  employer_lines: EmployerLine[]; employer_total: number; monthly_ctc: number; annual_ctc: number;
  contract_total: number | null; contract_months: number | null; problem: string | null; warning: string | null;
}
/** What the live split asks for: the yearly basic salary and either a saved structure or chosen components. */
export interface CtcPreviewBody {
  annual_basic: number; structure_id?: number | null; component_ids?: number[];
  employer_contributions?: boolean; start_date?: string | null; end_date?: string | null;
}
