import type { SalaryComponentCalcType, SalaryComponentKind } from './salaryComponent.types';

/** A structure as listed: how many allowances and deductions it has. */
export interface SalaryStructure {
  id: number;
  name: string;
  description: string | null;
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
export interface SalaryStructureOption { id: number; name: string; is_active: boolean }

export interface SalaryStructureParams { search?: string; active?: 'true' | 'false' }

export interface SalaryStructureBody {
  name: string;
  description: string | null;
  is_active: boolean;
  component_ids: number[];
}
