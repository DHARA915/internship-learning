export type PayslipStatus = 'draft' | 'confirmed' | 'paid';

/** What the signed-in person may do with one payslip (the server decides from permission, status and the HR ladder). */
export interface PayslipCan { confirm: boolean; pay: boolean; make_draft: boolean; regenerate: boolean; delete: boolean; download: boolean }

export interface Payslip {
  id: number; employee_id: number; employee_name: string; badge_id: string | null; employee_photo_url: string | null; department: string | null; job_position: string | null;
  period_start: string; period_end: string; status: PayslipStatus; paid_on: string | null;
  basic: number; gross: number; deductions: number; loss_of_pay_amount: number; net: number;
  wage_type: 'monthly' | 'hourly';
  /** What the pay lost: days for a monthly payslip, hours (as minutes) for an hourly one. */
  loss_of_pay_days: number; lost_minutes: number;
  can: PayslipCan;
}

export interface PayslipLine { id: number; sort_order: number; kind: 'earning' | 'deduction' | 'employer'; source: 'basic' | 'component' | 'balancing' | 'overtime' | 'loss_of_pay'; name: string; rule_text: string; amount: number }

export interface PayslipDetail extends Payslip {
  contract_id: number | null; contract_name: string; structure_name: string | null;
  calendar_days: number; working_days: number; not_employed_days: number; unpaid_leave_days: number; absent_days: number; paid_days: number;
  /** Hourly payslips: the hours behind the pay (0 for monthly). */
  worked_minutes: number; paid_leave_minutes: number; expected_minutes: number; short_minutes: number;
  /** Monthly payslips: the monthly CTC the pay was split from and what the company paid inside it (null / 0 for hourly). */
  monthly_ctc: number | null; employer_contributions: number;
  overtime_minutes: number; allowances: number; overtime_amount: number; generated_at: string; confirmed_at: string | null;
  lines: PayslipLine[];
}

export interface PayslipPage { data: Payslip[]; total: number; page: number; per_page: number }
export interface PayslipParams { search?: string; status?: string; month?: string; employee_id?: number; page?: number; per_page?: number; sort?: string; order?: 'asc' | 'desc' }

export type GenerateOutcome = 'create' | 'refresh' | 'skip';
export interface GeneratePreviewRow {
  employee_id: number; employee_name: string; badge_id: string | null; outcome: GenerateOutcome; reason: string | null; gross: number | null; net: number | null;
}
export interface GenerateResult { created: number; refreshed: number; skipped: { employee_id: number; employee_name: string; reason: string }[] }
/** What a status change or delete did: how many, and a line for each one left alone. */
export interface BulkResult { done: number; skipped: string[] }
