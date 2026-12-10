import type { LeaveMark } from '../../../shared/leaveMark';

/** Attendance → Dashboard: the numbers the API returns. */
export interface AttendanceDashboard {
  view: 'own' | 'team';
  today: { date: string; headcount: number; present: number; late: number; running: number; not_checked_in: number; on_leave: number; my_leave: LeaveMark | null; late_people: { name: string; badge_id: string; late_minutes: number }[] };
  month: { from: string; to: string; days: number; worked_minutes: number; late_days: number; early_out_days: number; short_days: number; approved_overtime_minutes: number; full_days: number; half_days: number; absent_days: number };
  trend: { date: string; present: number; late: number; worked_minutes: number }[];
  pending: { attendance_requests: number; overtime_requests: number; to_validate: number };
}
