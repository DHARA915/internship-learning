import type { LeaveMark } from './attendance.types.js';

/** Attendance → Check-in / Check-out clock and log: the shapes the API returns. */

/** Where the employee's clock is right now. */
export type ClockStatus = 'not_started' | 'running' | 'checked_out';

/** An earlier day the hourly job closed because nobody checked out. */
export interface AutoClosedDay {
  attendance_date: string;
  closed_at: string;
  /** The closing moment in the company's time zone, e.g. "10 Dec, 00:00", ready to show. */
  closed_label: string;
}

export interface ClockState {
  /** The server's time when this answer was made; the screen counts forward from it. */
  server_time: string;
  status: ClockStatus;
  /** The day the numbers below belong to (a running clock may belong to an earlier day). */
  attendance_date: string | null;
  /** When the running session started. */
  since: string | null;
  first_in: string | null;
  last_out: string | null;
  /** Everything worked on that day up to server_time (a running session counts up to it). */
  worked_seconds: number;
  break_minutes: number;
  sessions: number;
  /** The most recent day closed automatically in the last few days, if any. */
  auto_closed: AutoClosedDay | null;
  /** Approved leave today: the clock still works (the day is judged on nothing for a full day of leave) but the screen says so. */
  leave_today: LeaveMark | null;
}

/** One row of the Check-in / Check-out Log: one check-in → check-out session. */
export interface ActivityRow {
  id: number;
  attendance_id: number;
  employee: { id: number; name: string; badge_id: string; photo_url: string | null };
  attendance_date: string;
  check_in_at: string;
  /** Empty while the session is running. */
  check_out_at: string | null;
  /** Date and time of the check-in / check-out in the company's time zone (the day can differ from attendance_date after midnight). */
  check_in_date: string;
  check_in_time: string;
  check_out_date: string | null;
  check_out_time: string | null;
  /** Length of the session in seconds (a running one counts up to now). */
  duration_seconds: number;
  is_open: boolean;
  /** clock = pressed by the employee, auto = closed by the hourly job. */
  source: string;
}

export interface ActivityList { data: ActivityRow[]; total: number; page: number; per_page: number }
