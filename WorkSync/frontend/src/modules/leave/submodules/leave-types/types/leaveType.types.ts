/** Shapes the Leave Types API returns (the same as the backend's types/leave). */
export interface LeaveType {
  id: number; name: string; payment: 'paid' | 'unpaid'; total_days: number; require_approval: boolean; require_attachment: boolean;
  exclude_company_leaves: boolean; exclude_holidays: boolean; max_days_per_request: number | null; reset_period: 'none' | 'monthly' | 'yearly';
  reset_month: number | null; reset_day: number | null; carryforward: 'none' | 'carry' | 'carry_expire'; carryforward_max: number | null;
  carryforward_expire_months: number | null; description: string | null; is_active: boolean;
  /** When and by whom it can be taken. */
  max_days_per_month: number | null; allow_half_day: boolean; min_notice_days: number; eligible_gender: 'all' | 'female' | 'male'; min_service_months: number; attachment_after_days: number | null;
  /** What still uses it (the list says, so making it inactive can name them): employee balances and leave requests. */
  balance_count?: number; request_count?: number;
}
export type LeaveTypeBody = Omit<LeaveType, 'id' | 'balance_count' | 'request_count'>;
export interface LeaveTypeParams { search?: string; payment?: string; is_active?: string }
