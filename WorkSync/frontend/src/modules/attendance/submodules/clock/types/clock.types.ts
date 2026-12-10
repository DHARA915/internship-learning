/** Attendance → Check-in / Check-out: what the API returns (mirrors backend attendance.clock.types). */
import type { LeaveMark } from '../../../shared/leaveMark';

export type ClockStatus = 'not_started' | 'running' | 'checked_out';

export interface AutoClosedDay {
  attendance_date: string;
  closed_at: string;
  /** The closing moment in the company's time zone, e.g. "10 Dec, 00:00". */
  closed_label: string;
}

export interface ClockState {
  /** The server's time when this answer was made; the timer counts forward from it. */
  server_time: string;
  status: ClockStatus;
  attendance_date: string | null;
  since: string | null;
  first_in: string | null;
  last_out: string | null;
  /** Everything worked on that day up to server_time (a running session counts up to it). */
  worked_seconds: number;
  break_minutes: number;
  sessions: number;
  auto_closed: AutoClosedDay | null;
  /** Approved leave today: the clock still works, but the screen says so. */
  leave_today: LeaveMark | null;
}

/** One row of the Check-in / Check-out Log: one check-in → check-out session. */
export interface ActivityRow {
  id: number;
  attendance_id: number;
  employee: { id: number; name: string; badge_id: string; photo_url: string | null };
  attendance_date: string;
  check_in_at: string;
  check_out_at: string | null;
  /** Date and time in the company's time zone. */
  check_in_date: string;
  check_in_time: string;
  check_out_date: string | null;
  check_out_time: string | null;
  duration_seconds: number;
  is_open: boolean;
  source: string;
}

export interface ActivityList { data: ActivityRow[]; total: number; page: number; per_page: number }

/** Manager / HR tabs of the log: my own sessions, or my team's (everyone my scope reaches except me). */
export type ActivityView = 'own' | 'team';

export interface ActivityFilters {
  name_or_badge?: string;
  employee_id?: string;
  company_id?: string;
  department_id?: string;
  job_position_id?: string;
  shift_id?: string;
  work_type_id?: string;
  reporting_manager_id?: string;
  date_from?: string;
  date_to?: string;
}
export interface ActivityListParams extends ActivityFilters { view?: ActivityView; page: number; per_page: number }
