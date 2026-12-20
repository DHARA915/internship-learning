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
  wage: number;
  hourly_wage: number | null;
  annual_basic: number | null;
  salary_structure_id: number | null;
  /** The chosen structure's name. */
  salary_structure: string | null;
  department_id: number | null;
  job_position_id: number | null;
  job_role_id: number | null;
  contract_document: string | null;
  /** Monthly contracts: are the company's PF and gratuity counted in the CTC? (The rates are in the payroll settings.) */
  employer_contributions: boolean;
  deduct_leave_from_basic_pay: boolean;
  calculate_daily_leave_amount: boolean;
  deduction_for_one_leave_amount: number;
  daily_leave_amount_base: string;
  daily_leave_amount_divisor: string;
  note: string | null;
}

/** Extra names on GET /api/contracts/:id (detail view). */
/** What the viewer may do with a contract, decided by the server (permission, the HR ladder, not their own, not an ended one). */
export interface ContractCan { edit: boolean; delete: boolean }

export interface ContractDetail extends Contract {
  can: ContractCan;
  employee_photo_url: string | null;
  employee_job_position: string | null;
  employee_department: string | null;
  /** The day the employee joined: a contract starts on it or later. */
  employee_joining_date: string | null;
  department: string | null;
  job_position: string | null;
  job_role: string | null;
}

/** One row of the Contracts list. */
export interface ContractListItem {
  can: ContractCan;
  id: number;
  contract_name: string;
  contract_status: ContractStatus;
  contract_start_date: string;
  contract_end_date: string | null;
  wage_type: string;
  wage: number;
  annual_basic: number | null;
  salary_structure_id: number | null;
  /** The chosen structure's name. */
  salary_structure: string | null;
  employee_id: number;
  employee_name: string;
  employee_badge_id: string | null;
  employee_photo_url: string | null;
}

export type ContractSortKey = 'contract_name' | 'employee' | 'contract_start_date' | 'contract_end_date' | 'wage' | 'contract_status';

/** Filter values (all strings, as in the URL); contract_status is comma-separated. */
export interface ContractFilters {
  employee_id?: string; wage_type?: string; contract_status?: string;
  company_id?: string; department_id?: string; job_position_id?: string; job_role_id?: string;
  start_from?: string; start_to?: string; end_from?: string; end_to?: string; wage_min?: string; wage_max?: string;
}

export interface ContractListParams extends ContractFilters {
  view?: 'own' | 'team';
  page: number; per_page: number; sort: ContractSortKey; order: 'asc' | 'desc'; search?: string;
}

export interface ContractPage { data: ContractListItem[]; total: number; page: number; per_page: number }

/** Salary block on the employee form. */
export interface ContractSummary {
  id: number;
  contract_name: string;
  contract_status: ContractStatus;
  wage: number;
  annual_basic: number | null;
  hourly_wage: number | null;
  contract_start_date: string;
  contract_end_date: string | null;
}

/** New document to upload, or remove the current one; null = unchanged. */
export type DocumentChange = { file: File } | { remove: true } | null;

/** What picking an employee fills into a new contract (their work information). */
export interface EmployeeContractDefaults {
  department_id: number | null; job_position_id: number | null; job_role_id: number | null;
  department: string | null; job_position: string | null; job_role: string | null;
  date_joining: string | null;
  /** The employee's type is Full-Time: a new contract starts with employer contributions on. */
  is_full_time: boolean;
}
