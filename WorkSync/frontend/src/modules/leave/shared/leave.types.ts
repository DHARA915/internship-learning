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

/** One balance: an employee's days of one leave type. `can` says what the viewer may do with it (the server decides). */
export interface LeaveBalance {
  id: number; employee: { id: number; name: string; badge_id: string | null; photo_url: string | null }; leave_type: { id: number; name: string; payment: 'paid' | 'unpaid' };
  assigned_days: number; carryforward_days: number; used_days: number; total_days: number; available_days: number; assigned_date: string; can: { edit: boolean; delete: boolean };
}
export interface LeaveBalancePage { data: LeaveBalance[]; total: number; page: number; per_page: number }
export interface LeaveBalanceParams { view?: 'own' | 'team'; name_or_badge?: string; leave_type_id?: string; page: number; per_page: number }
export interface LeaveLedgerEntry { id: number; change_days: number; reason: string; balance_after: number; note: string | null; actor_name: string | null; created_at: string }
export interface AssignLeaveBody { employee_ids: number[]; leave_type_id: number; days: number; carryforward_days: number; assigned_date: string }
export interface AdjustBalanceBody { assigned_days: number; carryforward_days: number; assigned_date: string; note: string | null }

export type LeaveRequestStatus = 'requested' | 'approved' | 'rejected' | 'cancelled';
export type Breakdown = 'full' | 'first_half' | 'second_half';

/** A leave request as the API returns it; `can` is what the viewer may do with it (the server decides). */
export interface LeaveRequest {
  id: number; start_date: string; end_date: string; start_breakdown: Breakdown; end_breakdown: Breakdown; days: number; description: string;
  attachment_url: string | null; attachment_name: string | null; status: LeaveRequestStatus; decided_by_name: string | null; decided_at: string | null; decision_reason: string | null; created_at: string;
  employee: { id: number; name: string; badge_id: string | null; photo_url: string | null }; leave_type: { id: number; name: string; payment: 'paid' | 'unpaid' };
  can: { edit: boolean; cancel: boolean; delete: boolean };
}
export interface LeaveRequestPage { data: LeaveRequest[]; total: number; page: number; per_page: number }
export interface MyRequestParams { status?: string; leave_type_id?: string; date_from?: string; date_to?: string; page: number; per_page: number }
export interface LeaveRequestBody {
  leave_type_id: number; start_date: string; end_date: string; start_breakdown: Breakdown; end_breakdown: Breakdown; description: string; remove_attachment?: boolean;
}
/** The live check under the form: the days the dates count, the days still free, and the first problem under each field. */
export interface LeavePreview { days: number; available_days: number | null; errors: Record<string, string> }
export interface PreviewParams { leave_type_id: number; start_date: string; end_date: string; start_breakdown: Breakdown; end_breakdown: Breakdown; exclude_id?: number }
