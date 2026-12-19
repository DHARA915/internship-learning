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
  wage: number;
  annual_basic: number | null;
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
  contract_start_date: string;
  contract_end_date: string | null;
  wage: number;
  annual_basic: number | null;
  hourly_wage: number | null;
}

/** What picking an employee fills into a new contract: their work information (department, job position, job role, shift, work type, joining date). */
export interface EmployeeContractDefaults {
  department_id: number | null;
  job_position_id: number | null;
  job_role_id: number | null;
  shift_id: number | null;
  work_type_id: number | null;
  date_joining: string | null;
  /** The employee's type is Full-Time: a new contract starts with employer contributions on. */
  is_full_time: boolean;
}
