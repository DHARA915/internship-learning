export const PAYSLIP_STATUSES = ['draft', 'confirmed', 'paid'] as const;
export type PayslipStatus = (typeof PAYSLIP_STATUSES)[number];

/** What the signed-in person may do with one payslip (permission, status and the HR ladder). */
export interface PayslipCan { confirm: boolean; pay: boolean; make_draft: boolean; delete: boolean; download: boolean }

export interface PayslipListItem {
  id: number; employee_id: number; employee_name: string; badge_id: string | null; employee_photo_url: string | null; department: string | null; job_position: string | null;
  period_start: string; period_end: string; status: PayslipStatus; paid_on: string | null;
  basic: number; gross: number; deductions: number; loss_of_pay_amount: number; net: number;
  wage_type: 'monthly' | 'hourly';
  /** What the pay lost: days for a monthly payslip (loss_of_pay_days), hours for an hourly one (lost_minutes). */
  loss_of_pay_days: number; lost_minutes: number;
}
export interface PayslipListRow extends PayslipListItem { can: PayslipCan }

export interface PayslipLineRow { id: number; sort_order: number; kind: 'earning' | 'deduction'; source: 'basic' | 'component' | 'balancing' | 'overtime' | 'loss_of_pay'; name: string; rule_text: string; amount: number }

export interface PayslipDetail extends PayslipListRow {
  contract_id: number | null; contract_name: string; structure_name: string | null;
  calendar_days: number; working_days: number; not_employed_days: number; unpaid_leave_days: number; absent_days: number; paid_days: number;
  /** Hourly payslips: hours behind the pay (all 0 for monthly). */
  worked_minutes: number; paid_leave_minutes: number; expected_minutes: number; short_minutes: number;
  overtime_minutes: number; allowances: number; overtime_amount: number; generated_at: string; confirmed_at: string | null;
  lines: PayslipLineRow[];
}

/** What generating (or previewing) one employee's payslip does: make a new one, make a draft again, or skip with the reason. */
export type GenerateOutcome = 'create' | 'refresh' | 'skip';
/** How the employee's month went, for the Generate preview (days inside the contract only; overtime in minutes). */
export interface GenerateDays { present: number; absent: number; paid_leave: number; unpaid_leave: number; week_off: number; holiday: number; working: number; paid: number; overtime_minutes: number }
export interface GeneratePreviewRow {
  employee_id: number; employee_name: string; badge_id: string | null; outcome: GenerateOutcome; reason: string | null; gross: number | null; net: number | null;
  /** Null for an employee who is skipped before any calculation (already confirmed or paid) or whose month cannot be calculated. */
  days: GenerateDays | null;
}
/** An employee who can be given a payslip for the chosen month: active, joined by then, with a contract that covers it. */
export interface EligibleEmployee { id: number; name: string; badge_id: string | null }
