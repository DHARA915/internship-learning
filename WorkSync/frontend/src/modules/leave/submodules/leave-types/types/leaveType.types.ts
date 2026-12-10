/** Shapes the Leave Types API returns (the same as the backend's types/leave). */
export interface LeaveType {
  id: number; name: string; payment: 'paid' | 'unpaid'; total_days: number; require_approval: boolean; require_attachment: boolean;
  exclude_company_leaves: boolean; exclude_holidays: boolean; max_days_per_request: number | null; reset_period: 'none' | 'monthly' | 'yearly';
  reset_month: number | null; reset_day: number | null; carryforward: 'none' | 'carry' | 'carry_expire'; carryforward_max: number | null;
  carryforward_expire_months: number | null; description: string | null; is_active: boolean;
}
export type LeaveTypeBody = Omit<LeaveType, 'id'>;
export interface LeaveTypeParams { search?: string; payment?: string; is_active?: string }
