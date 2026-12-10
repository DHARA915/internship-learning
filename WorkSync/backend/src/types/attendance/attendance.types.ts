import type { PendingReason } from '../../utils/attendanceReasons.js';

/** Attendance → Attendances, My Attendances, Attendance Requests and Dashboard: the shapes the API returns. */

/** What the signed-in user may do with one row (the screens show only these buttons). */
export interface DayCan {
  edit: boolean; delete: boolean;
  /** The employee may ask for this day to be confirmed or corrected (their own, closed, nothing waiting). */
  request: boolean;
  /** A waiting confirmation / time change request for this day is theirs to decide: the screen offers "Review request". */
  review: boolean;
  /** The overtime request waiting for this day is theirs to decide. */
  review_overtime: boolean;
  /** The employee may apply for this day's overtime (from 30 minutes, nothing waiting or approved yet). */
  request_overtime: boolean;
  /** The employee may change / withdraw their own overtime request for this day (until it is approved). */
  edit_overtime: boolean; delete_overtime: boolean;
}

/** Approved leave on a day: which leave and which part of the day it takes (Attendance reads it from Leave, never stores it). */
export interface LeaveMark { leave_type: string; payment: 'paid' | 'unpaid'; part: 'full' | 'first_half' | 'second_half' }

export interface AttendanceDay {
  id: number;
  /** Full Day / Half Day / Absent from the time worked against the shift minimum; empty while the day is still running. */
  day_credit: 'full' | 'half' | 'absent' | null;
  employee: { id: number; name: string; badge_id: string; photo_url: string | null };
  /** Approved leave covering this day, if any (a day worked on leave still shows it). */
  leave: LeaveMark | null;
  attendance_date: string;
  /** The shift the day was worked under, with its hours in company time (HH:MM). */
  shift: { id: number; name: string; start_time: string | null; end_time: string | null } | null;
  /** First check-in / last check-out in the company's time zone, "HH:MM:SS". */
  check_in_time: string | null;
  check_out_time: string | null;
  worked_minutes: number;
  break_minutes: number;
  late_minutes: number;
  early_out_minutes: number;
  short_minutes: number;
  /** Hours worked beyond the shift's minimum (what an overtime request may ask for). */
  overtime_minutes: number;
  /** What an approver accepted (payroll reads this). */
  approved_overtime_minutes: number;
  ot_status: 'none' | 'pending' | 'approved' | 'rejected';
  clock_status: 'working' | 'closed' | 'auto_closed';
  is_validated: boolean;
  source: string;
  notes: string | null;
  /** Why it is Pending, empty when Confirmed or still Working. */
  pending_reasons: PendingReason[];
  /** The time-correction or confirmation request waiting for this day, if any. */
  open_request: { id: number; kind: 'attendance' | 'confirmation' } | null;
  /** The overtime request waiting for this day, if any. */
  open_overtime: { id: number } | null;
  /** The day's latest overtime request, whatever its status. */
  overtime_request: { id: number; status: 'requested' | 'approved' | 'rejected' } | null;
  can: DayCan;
}
export interface AttendanceList { data: AttendanceDay[]; total: number; page: number; per_page: number }

export interface AttendanceSession { id: number; check_in_at: string; check_out_at: string | null; check_in_date: string; check_in_time: string; check_out_date: string | null; check_out_time: string | null; source: string }
export interface AttendanceDetail extends AttendanceDay { sessions: AttendanceSession[]; requests: AttendanceRequest[] }

export type RequestKind = 'attendance' | 'overtime' | 'confirmation';
export interface RequestCan { edit: boolean; delete: boolean; approve: boolean; reject: boolean }
export interface AttendanceRequest {
  id: number;
  employee: { id: number; name: string; badge_id: string; photo_url: string | null };
  kind: RequestKind;
  attendance_date: string;
  shift: string | null;
  activity_id: number | null;
  check_in_date: string | null; check_in_time: string | null; check_out_date: string | null; check_out_time: string | null;
  overtime_minutes: number;
  /** The day as it is now, so the approver sees what the request changes (company time, HH:MM). */
  current_in: string | null; current_out: string | null;
  /** Why the day is Pending (a confirmation request is about exactly these). */
  pending_reasons: PendingReason[];
  /** The day's worked minutes and overtime available, so the approver sees what the request is about. */
  worked_minutes: number | null;
  day_overtime_minutes: number | null;
  description: string;
  status: 'requested' | 'approved' | 'rejected';
  decided_by: string | null;
  decided_at: string | null;
  decision_reason: string | null;
  created_at: string;
  can: RequestCan;
}
export interface RequestList { data: AttendanceRequest[]; total: number; page: number; per_page: number; counts: { requested: number } }

export interface BulkResult { done: number; skipped: { id: number; reason: string }[] }

export interface DashboardData {
  view: 'own' | 'team';
  today: { date: string; headcount: number; present: number; late: number; running: number; not_checked_in: number; /** People on approved leave today (not counted as "not checked in"). */ on_leave: number; /** The viewer's own leave today (own view). */ my_leave: LeaveMark | null; late_people: { name: string; badge_id: string; late_minutes: number }[] };
  month: { from: string; to: string; days: number; worked_minutes: number; late_days: number; early_out_days: number; short_days: number; approved_overtime_minutes: number;
    /** Confirmed days this month by credit. */ full_days: number; half_days: number; absent_days: number };
  trend: { date: string; present: number; late: number; worked_minutes: number }[];
  pending: { attendance_requests: number; overtime_requests: number; to_validate: number };
}

/** Attendance → Calendar: Confirmed days only. */
export interface CalendarDay {
  date: string;
  /** How many Confirmed days that date has (one per employee). */
  confirmed: number;
  worked_minutes: number;
  approved_overtime_minutes: number;
  /** Confirmed days of the cell counted as days worked: a Full Day is 1, a Half Day 0.5, Absent 0. */
  credit_days: number;
  /** That person's credit when the cell is one person's day (empty when there is no shift minimum to judge it by). */
  day_credit: 'full' | 'half' | 'absent' | null;
  /** First check-in / last check-out (company time, HH:MM) when the cell is one person's day (own view or one employee chosen). */
  check_in_time: string | null;
  check_out_time: string | null;
  /** People on approved leave that date (team cells). */
  on_leave: number;
  /** That person's leave when the cell is one person's day. */
  leave: LeaveMark | null;
}
export interface CalendarMonth { month: string; view: 'own' | 'team'; days: CalendarDay[] }

export interface CalendarEntry {
  employee: { id: number; name: string; badge_id: string; photo_url: string | null };
  shift: string | null;
  check_in_time: string | null;
  check_out_time: string | null;
  worked_minutes: number;
  break_minutes: number;
  late_minutes: number;
  early_out_minutes: number;
  short_minutes: number;
  approved_overtime_minutes: number;
  day_credit: 'full' | 'half' | 'absent' | null;
}
/** Who is on approved leave on a day, for the day's details. */
export interface CalendarLeaveEntry { employee: { id: number; name: string; badge_id: string; photo_url: string | null }; leave: LeaveMark }
export interface CalendarDayDetail { date: string; entries: CalendarEntry[]; on_leave: CalendarLeaveEntry[] }
