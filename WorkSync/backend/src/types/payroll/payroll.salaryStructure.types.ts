import type { SalaryComponentCalcType, SalaryComponentKind } from './payroll.salaryComponent.types.js';

/** One structure as stored. */
export interface SalaryStructure {
  id: number;
  name: string;
  description: string | null;
  /** Monthly structures split a monthly CTC; Hourly ones only add to the hours' pay. */
  pay_type: 'monthly' | 'hourly';
  /** The basic's share of the monthly CTC (monthly structures only). */
  basic_percent: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** A component of a structure with its own definition (the rule the payslip applies to the contract wage). */
export interface SalaryStructureLine {
  structure_id: number;
  component_id: number;
  name: string;
  kind: SalaryComponentKind;
  calc_type: SalaryComponentCalcType;
  value: number;
  component_active: boolean;
}

/** A structure as listed: how many allowances and deductions it has, and how many contracts use it. */
export interface SalaryStructureListItem extends SalaryStructure {
  contract_count: number;
  component_count: number;
  allowance_count: number;
  deduction_count: number;
  employer_count: number;
}

export interface SalaryStructureDetail extends SalaryStructure {
  lines: SalaryStructureLine[];
  used_in: { count: number; label: string }[];
}
