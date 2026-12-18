import type { SalaryComponentCalcType, SalaryComponentKind } from './salaryComponent.types';

export type PayType = 'monthly' | 'hourly';

/** A structure as listed: how many allowances and deductions it has. */
export interface SalaryStructure {
  id: number;
  name: string;
  description: string | null;
  pay_type: PayType;
  /** The basic's share of the monthly CTC (monthly structures only). */
  basic_percent: number | null;
  is_active: boolean;
  /** How many contracts use it. */
  contract_count: number;
  component_count: number;
  allowance_count: number;
  deduction_count: number;
  employer_count: number;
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

export interface SalaryStructureDetail extends Omit<SalaryStructure, 'contract_count' | 'component_count' | 'allowance_count' | 'deduction_count' | 'employer_count'> {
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
  basic_percent: number | null;
  is_active: boolean;
  component_ids: number[];
}

/** One row of a monthly CTC split: what is paid (earning), taken from the employee (deduction) or paid by the company inside the CTC (employer). */
export interface CtcBreakupLine { kind: 'earning' | 'deduction' | 'employer'; source: 'basic' | 'component' | 'balancing'; name: string; rule_text: string; amount: number }
export interface CtcBreakup {
  monthly_ctc: number; basic: number; allowances: number; balancing: number; employer_contributions: number; deductions: number; gross: number;
  lines: CtcBreakupLine[];
  /** Set when the structure takes more than the CTC. */
  problem: string | null;
}
/** What the live split asks for: the CTC and either a saved structure or a basic percent with chosen components. */
export interface CtcPreviewBody { annual_ctc: number; structure_id?: number | null; basic_percent?: number | null; component_ids?: number[] }
