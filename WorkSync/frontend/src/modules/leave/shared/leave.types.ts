/** Shapes the leave configuration API returns (the same as the backend's types/leave). */
export interface LeaveType {
  id: number; name: string; payment: 'paid' | 'unpaid'; total_days: number; require_approval: boolean; require_attachment: boolean;
  exclude_company_leaves: boolean; exclude_holidays: boolean; max_days_per_request: number | null; reset_period: 'none' | 'monthly' | 'yearly';
  reset_month: number | null; reset_day: number | null; carryforward: 'none' | 'carry' | 'carry_expire'; carryforward_max: number | null;
  carryforward_expire_months: number | null; description: string | null; is_active: boolean;
}
export type LeaveTypeBody = Omit<LeaveType, 'id'>;

export interface Holiday {
  id: number; name: string; start_date: string; end_date: string; is_recurring: boolean; is_for_all: boolean; company_id: number | null;
  company_name: string | null; description: string | null; days: number; audience_count: number;
}
export interface HolidayDetail extends Holiday { department_ids: number[]; job_position_ids: number[]; employee_ids: number[] }
export interface HolidayBody {
  name: string; start_date: string; end_date: string; is_recurring: boolean; is_for_all: boolean; company_id: number | null; description: string | null;
  department_ids: number[]; job_position_ids: number[]; employee_ids: number[];
}

export interface CompanyLeave { id: number; weekday: number; week_of_month: number | null; company_id: number | null; company_name: string | null }
export type CompanyLeaveBody = Pick<CompanyLeave, 'weekday' | 'week_of_month' | 'company_id'>;

export interface RestrictedPeriod {
  id: number; title: string; start_date: string; end_date: string; description: string | null; department_ids: number[]; job_position_ids: number[];
  allowed_leave_type_ids: number[]; department_names: string[]; job_position_names: string[]; allowed_leave_type_names: string[];
}
export interface RestrictedPeriodBody {
  title: string; start_date: string; end_date: string; description: string | null; department_ids: number[]; job_position_ids: number[]; allowed_leave_type_ids: number[];
}

export interface LeaveTypeParams { search?: string; payment?: string; is_active?: string }
export interface YearParams { search?: string; year?: string }
