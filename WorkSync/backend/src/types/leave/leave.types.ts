export interface LeaveTypeRow {
  id: number; name: string; payment: 'paid' | 'unpaid'; total_days: number; require_approval: boolean; require_attachment: boolean;
  exclude_company_leaves: boolean; exclude_holidays: boolean; max_days_per_request: number | null; reset_period: 'none' | 'monthly' | 'yearly';
  reset_month: number | null; reset_day: number | null; carryforward: 'none' | 'carry' | 'carry_expire'; carryforward_max: number | null;
  carryforward_expire_months: number | null; description: string | null; is_active: boolean; created_at: string; updated_at: string;
  /** When and by whom the type can be taken (see the migration `leave_type_policies`). */
  max_days_per_month: number | null; allow_half_day: boolean; min_notice_days: number; eligible_gender: 'all' | 'female' | 'male'; min_service_months: number; attachment_after_days: number | null;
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

export interface LeaveBalanceRow {
  id: number; employee_id: number; employee_name: string; badge_id: string | null; photo_url: string | null; leave_type_id: number; leave_type_name: string; payment: 'paid' | 'unpaid';
  assigned_days: number; carryforward_days: number; used_days: number; assigned_date: string; carryforward_expires_on: string | null; updated_at: string;
}
/** A balance as the API returns it: the figures worked out, and what the viewer may do with it. */
export interface LeaveBalance {
  id: number; employee: { id: number; name: string; badge_id: string | null; photo_url: string | null }; leave_type: { id: number; name: string; payment: 'paid' | 'unpaid' };
  assigned_days: number; carryforward_days: number; used_days: number; total_days: number; available_days: number; assigned_date: string; carryforward_expires_on: string | null;
  can: { edit: boolean; delete: boolean };
}
export interface LeaveLedgerEntry { id: number; change_days: number; reason: string; balance_after: number; note: string | null; actor_name: string | null; created_at: string }

export type LeaveRequestStatus = 'requested' | 'approved' | 'rejected' | 'cancelled';
export type LeaveBreakdown = 'full' | 'first_half' | 'second_half';

export interface LeaveRequestRow {
  id: number; employee_id: number; employee_name: string; badge_id: string | null; photo_url: string | null; leave_type_id: number; leave_type_name: string; payment: 'paid' | 'unpaid';
  start_date: string; end_date: string; start_breakdown: LeaveBreakdown; end_breakdown: LeaveBreakdown; days: number; description: string;
  attachment_url: string | null; attachment_name: string | null; status: LeaveRequestStatus; decided_by_name: string | null; decided_at: string | null; decision_reason: string | null; created_at: string;
}
/** A request as the API returns it, with what the viewer may do with it (the server decides). */
export interface LeaveRequest extends Omit<LeaveRequestRow, 'employee_name' | 'badge_id' | 'photo_url' | 'leave_type_id' | 'leave_type_name' | 'payment' | 'employee_id'> {
  employee: { id: number; name: string; badge_id: string | null; photo_url: string | null };
  leave_type: { id: number; name: string; payment: 'paid' | 'unpaid' };
  can: { edit: boolean; cancel: boolean; delete: boolean };
}

/** A request in Leave Requests (the approver's list): what the approver may do with it, the employee's balance of that leave type, and who else is off. */
export interface LeaveApprovalRequest extends Omit<LeaveRequest, 'can'> { can: { approve: boolean; reject: boolean; cancel: boolean } }
export interface LeaveApprovalDetail extends LeaveApprovalRequest {
  /** The employee's balance of this leave type (null for a type without a yearly limit). `waiting_days` is what their other waiting requests hold back. */
  balance: { total_days: number; used_days: number; available_days: number; waiting_days: number } | null;
  /** Colleagues of the same department on approved leave at the same time (a few names). */
  on_leave_too: string[];
  /** For a waiting request: which rule of its leave type it no longer follows (the type's rules can be edited at any time), or null. */
  policy_problem: string | null;
}

/** One person's leave on a day of the Leave Calendar: approved, or still waiting for a decision. */
export interface CalendarLeave { status: 'approved' | 'requested'; leave_type: string; payment: 'paid' | 'unpaid'; part: 'full' | 'first_half' | 'second_half' }
/** One date of the Leave Calendar. */
export interface LeaveCalendarDay {
  date: string;
  /** People with approved leave that date, and people whose leave still waits for a decision. */
  on_leave: number;
  waiting: number;
  /** That person's leave when the cell is one person's day (mine, or one employee chosen). */
  leave: CalendarLeave | null;
  /** Company holidays (names) and whether the date is a weekly off. */
  holidays: string[];
  weekly_off: boolean;
}
export interface LeaveCalendarMonth { month: string; view: 'own' | 'team'; days: LeaveCalendarDay[] }
export interface LeaveCalendarEntry { employee: { id: number; name: string; badge_id: string; photo_url: string | null }; leave: CalendarLeave }
export interface LeaveCalendarDayDetail { date: string; holidays: string[]; weekly_off: boolean; entries: LeaveCalendarEntry[] }

/** One person on leave, in the dashboard's lists. */
export interface DashboardLeave { employee_name: string; badge_id: string | null; leave_type: string; start_date: string; end_date: string; days: number }
/** Leave → Dashboard: my own leave (`own`), or my team's / everyone's (`team`, depending on the scope). */
export interface LeaveDashboard {
  view: 'own' | 'team';
  today: string;
  /** People in the view (team) or 1 (own). */
  headcount: number;
  /** Approved leave that covers today. `count` is the people, `people` the first few. */
  on_leave_today: { count: number; people: DashboardLeave[] };
  /** Approved leave starting in the next 30 days, soonest first; `starting_this_week` counts the next 7 days. */
  upcoming: DashboardLeave[];
  starting_this_week: number;
  /** Requests waiting for a decision: mine (own) or the ones this approver may decide (team). */
  waiting_requests: number;
  /** Approved days this year, by leave type and by the month the leave starts. */
  year: { year: number; days_taken: number; by_type: { name: string; days: number }[]; by_month: { month: number; days: number }[] };
  /** My balance per leave type (own only). */
  balances: { leave_type: string; total_days: number; used_days: number; available_days: number }[];
  /** The next company-wide holidays. */
  holidays: { name: string; start_date: string; end_date: string }[];
}
