/** Attendance → Calendar: the shapes the API returns (Confirmed days only). */
export type CalendarView = 'own' | 'team';

export interface CalendarDay {
  date: string;
  confirmed: number;
  worked_minutes: number;
  approved_overtime_minutes: number;
  /** Only when the cell is one person's day. */
  check_in_time: string | null;
  check_out_time: string | null;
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
}
export interface CalendarDayDetail { date: string; entries: CalendarEntry[] }

export interface CalendarParams { month: string; view: CalendarView; employee_id?: string; department_id?: string }
