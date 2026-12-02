export type ContractStatus = 'draft' | 'active' | 'expired' | 'terminated';

/** GET /api/contracts/:id */
export interface Contract {
  id: number;
  employee_id: number;
  employee_name: string;
  employee_badge_id: string | null;
  contract_name: string;
  contract_status: ContractStatus;
  contract_start_date: string;
  contract_end_date: string | null;
  wage_type: string;
  pay_frequency: string;
  wage: number;
  hourly_wage: number | null;
  monthly_ctc: number | null;
  filing_status: string | null;
  salary_structure: string | null;
  department_id: number | null;
  job_position_id: number | null;
  job_role_id: number | null;
  shift_id: number | null;
  work_type_id: number | null;
  contract_document: string | null;
  deduct_leave_from_basic_pay: boolean;
  calculate_daily_leave_amount: boolean;
  deduction_for_one_leave_amount: number;
  daily_leave_amount_base: string;
  loss_of_pay_is_pretax: boolean;
  daily_leave_amount_divisor: string;
  note: string | null;
}

/** Salary block on the employee form. */
export interface ContractSummary {
  id: number;
  contract_name: string;
  contract_status: ContractStatus;
  wage: number;
  monthly_ctc: number | null;
  hourly_wage: number | null;
}

/** New document to upload, or remove the current one; null = unchanged. */
export type DocumentChange = { file: File } | { remove: true } | null;
