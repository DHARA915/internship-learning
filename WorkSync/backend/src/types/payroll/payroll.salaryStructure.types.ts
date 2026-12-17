import type { SalaryComponentCalcType, SalaryComponentKind } from './payroll.salaryComponent.types.js';

/** One structure as listed: the row, how many components it has and what they come to on the sample basic. */
export interface SalaryStructure {
  id: number;
  name: string;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

/** A component inside a structure: its own definition, the override and the value that counts. */
export interface SalaryStructureLineRow {
  structure_id: number;
  component_id: number;
  name: string;
  kind: SalaryComponentKind;
  calc_type: SalaryComponentCalcType;
  /** The component's own value. */
  value: number;
  /** What this structure uses instead, or null. */
  value_override: number | null;
  component_active: boolean;
}

export interface SalaryStructureLine extends SalaryStructureLineRow {
  /** `value_override ?? value`. */
  effective_value: number;
  /** The amount on the sample basic pay. */
  amount: number;
}

export interface SalaryStructureTotals { gross: number; deductions: number; net: number; allowances: number }

export interface SalaryStructureListItem extends SalaryStructure {
  component_count: number;
  allowances_total: number;
  deductions_total: number;
}

export interface SalaryStructureDetail extends SalaryStructure {
  basic: number;
  lines: SalaryStructureLine[];
  totals: SalaryStructureTotals;
  used_in: { count: number; label: string }[];
}

/** What a structure's component rows are saved as. */
export interface SalaryStructureLineInput { component_id: number; value_override: number | null }
