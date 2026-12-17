import type { ContractInput } from '../../validators/payroll/payroll.contract.validator.js';

export type ContractRow = ContractInput & {
  id: number;
  contract_document: string | null;
  employee_name: string;
  employee_badge_id: string | null;
  employee_photo_url: string | null;
  employee_job_position: string | null;
  employee_department: string | null;
  department: string | null;
  job_position: string | null;
  job_role: string | null;
  shift: string | null;
  work_type: string | null;
  /** The chosen structure's name (the id is `salary_structure_id`). */
  salary_structure: string | null;
  created_at: string;
  updated_at: string;
};

/** One row of the Contracts list. */
export interface ContractListItem {
  id: number;
  contract_name: string;
  contract_status: string;
  contract_start_date: string;
  contract_end_date: string | null;
  wage_type: string;
  pay_frequency: string;
  wage: number;
  filing_status: string | null;
  salary_structure_id: number | null;
  /** The structure's name. */
  salary_structure: string | null;
  employee_id: number;
  employee_name: string;
  employee_badge_id: string | null;
  employee_photo_url: string | null;
}

/** Salary block on the employee form ("Salary (from the contract)"). */
export interface ContractSummary {
  id: number;
  contract_name: string;
  contract_status: string;
  wage: number;
  monthly_ctc: number | null;
  hourly_wage: number | null;
}
