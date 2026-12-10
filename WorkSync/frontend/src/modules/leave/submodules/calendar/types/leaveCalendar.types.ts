/** Leave → Calendar: the shapes the API returns. */
export type CalendarView = 'own' | 'team';
export type LeavePart = 'full' | 'first_half' | 'second_half';

/** One person's leave on a day: approved, or still waiting for a decision. */
export interface CalendarLeave { status: 'approved' | 'requested'; leave_type: string; payment: 'paid' | 'unpaid'; part: LeavePart }

export interface LeaveCalendarDay {
  date: string;
  /** People with approved leave that date, and people whose leave still waits for a decision. */
  on_leave: number;
  waiting: number;
  /** That person's leave when the cell is one person's day (mine, or one employee chosen). */
  leave: CalendarLeave | null;
  holidays: string[];
  weekly_off: boolean;
}
export interface LeaveCalendarMonth { month: string; view: CalendarView; days: LeaveCalendarDay[] }

export interface LeaveCalendarEntry { employee: { id: number; name: string; badge_id: string; photo_url: string | null }; leave: CalendarLeave }
export interface LeaveCalendarDayDetail { date: string; holidays: string[]; weekly_off: boolean; entries: LeaveCalendarEntry[] }

export interface LeaveCalendarParams { month: string; view: CalendarView; employee_id?: string; department_id?: string }
