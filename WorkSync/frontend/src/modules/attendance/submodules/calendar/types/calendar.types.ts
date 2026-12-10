import type { DayCredit } from '../../../shared/attendance.format';
import type { LeaveMark } from '../../../shared/leaveMark';

/** Attendance → Calendar: the shapes the API returns (Confirmed days only). */
export type CalendarView = 'own' | 'team';

export interface CalendarDay {
  date: string;
  confirmed: number;
  worked_minutes: number;
  approved_overtime_minutes: number;
  /** Days worked in the cell: Full Day 1, Half Day 0.5, Absent 0 (added up when several people were confirmed). */
  credit_days: number;
  /** One person's credit (empty when there is no shift minimum to judge it by, or several people share the cell). */
  day_credit: DayCredit | null;
  /** Only when the cell is one person's day. */
  check_in_time: string | null;
  check_out_time: string | null;
  /** People on approved leave that date (team cells). */
  on_leave: number;
  /** That person's leave when the cell is one person's day. */
  leave: LeaveMark | null;
}
export interface CalendarMonth { month: string; view: CalendarView; days: CalendarDay[] }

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
  day_credit: DayCredit | null;
}
export interface CalendarLeaveEntry { employee: { id: number; name: string; badge_id: string; photo_url: string | null }; leave: LeaveMark }
export interface CalendarDayDetail { date: string; entries: CalendarEntry[]; on_leave: CalendarLeaveEntry[] }

export interface CalendarParams { month: string; view: CalendarView; employee_id?: string; department_id?: string }
