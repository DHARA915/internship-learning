import type { SalaryComponentCalcType, SalaryComponentKind } from './salaryComponent.types';

/** A structure as listed: how many components it has and what they come to on the sample basic pay. */
export interface SalaryStructure {
  id: number;
  name: string;
  description: string | null;
  is_active: boolean;
  component_count: number;
  allowances_total: number;
  deductions_total: number;
  created_at: string;
  updated_at: string;
}

/** One component of a structure, worked out on the sample basic. */
export interface SalaryStructureLine {
  component_id: number;
  name: string;
  kind: SalaryComponentKind;
  calc_type: SalaryComponentCalcType;
  /** The component's own value. */
  value: number;
  value_override: number | null;
  /** The value that counts: the override, else the component's own. */
  effective_value: number;
  amount: number;
  component_active: boolean;
}

export interface SalaryStructureTotals { allowances: number; gross: number; deductions: number; net: number }

export interface SalaryStructureDetail extends Omit<SalaryStructure, 'component_count' | 'allowances_total' | 'deductions_total'> {
  basic: number;
  lines: SalaryStructureLine[];
  totals: SalaryStructureTotals;
  used_in: { count: number; label: string }[];
}

export interface SalaryStructureParams { search?: string; active?: 'true' | 'false' }

export interface SalaryStructureBody {
  name: string;
  description: string | null;
  components: { component_id: number; value_override: number | null }[];
}
