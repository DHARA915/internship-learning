export interface LeaveTypeRow {
  id: number; name: string; payment: 'paid' | 'unpaid'; total_days: number; require_approval: boolean; require_attachment: boolean;
  exclude_company_leaves: boolean; exclude_holidays: boolean; max_days_per_request: number | null; reset_period: 'none' | 'monthly' | 'yearly';
  reset_month: number | null; reset_day: number | null; carryforward: 'none' | 'carry' | 'carry_expire'; carryforward_max: number | null;
  carryforward_expire_months: number | null; description: string | null; is_active: boolean; created_at: string; updated_at: string;
}

export interface HolidayRow {
  id: number; name: string; start_date: string; end_date: string; is_recurring: boolean; is_for_all: boolean; company_id: number | null;
  company_name: string | null; description: string | null; days: number; audience_count: number;
}
export interface HolidayDetail extends HolidayRow { department_ids: number[]; job_position_ids: number[]; employee_ids: number[] }

export interface CompanyLeaveRow { id: number; weekday: number; week_of_month: number | null; company_id: number | null; company_name: string | null }

export interface RestrictedPeriodRow {
  id: number; title: string; start_date: string; end_date: string; description: string | null; department_ids: number[]; job_position_ids: number[];
  allowed_leave_type_ids: number[]; department_names: string[]; job_position_names: string[]; allowed_leave_type_names: string[];
}
