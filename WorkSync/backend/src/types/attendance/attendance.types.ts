/** Attendance → Attendances, My Attendances, Attendance Requests and Dashboard: the shapes the API returns. */

/** What the signed-in user may do with one row (the screens show only these buttons). */
export interface DayCan { validate: boolean; edit: boolean; delete: boolean }

export interface AttendanceDay {
  id: number;
  employee: { id: number; name: string; badge_id: string; photo_url: string | null };
  attendance_date: string;
  shift: { id: number; name: string } | null;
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
  can: DayCan;
}
export interface AttendanceList { data: AttendanceDay[]; total: number; page: number; per_page: number }

export interface AttendanceSession { id: number; check_in_at: string; check_out_at: string | null; check_in_date: string; check_in_time: string; check_out_date: string | null; check_out_time: string | null; source: string }
export interface AttendanceDetail extends AttendanceDay { sessions: AttendanceSession[]; requests: AttendanceRequest[] }

export interface RequestCan { edit: boolean; delete: boolean; approve: boolean; reject: boolean }
export interface AttendanceRequest {
  id: number;
  employee: { id: number; name: string; badge_id: string; photo_url: string | null };
  kind: 'attendance' | 'overtime';
  attendance_date: string;
  shift: string | null;
  activity_id: number | null;
  check_in_date: string | null; check_in_time: string | null; check_out_date: string | null; check_out_time: string | null;
  overtime_minutes: number;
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
  today: { date: string; headcount: number; present: number; late: number; running: number; not_checked_in: number; late_people: { name: string; badge_id: string; late_minutes: number }[] };
  month: { from: string; to: string; days: number; worked_minutes: number; late_days: number; early_out_days: number; short_days: number; approved_overtime_minutes: number };
  trend: { date: string; present: number; late: number; worked_minutes: number }[];
  pending: { attendance_requests: number; overtime_requests: number; to_validate: number };
}
