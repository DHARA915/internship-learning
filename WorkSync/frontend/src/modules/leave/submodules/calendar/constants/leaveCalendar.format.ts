import type { CalendarLeave, LeaveCalendarDay, LeavePart } from '../types/leaveCalendar.types';

const PART_LABEL: Record<LeavePart, string> = { full: '', first_half: ' (First Half)', second_half: ' (Second Half)' };
/** "" for a whole day, " (First Half)" / " (Second Half)" otherwise. */
export const leavePartLabel = (part: LeavePart) => PART_LABEL[part];

/** "Annual Leave", "Annual Leave (First Half)", and "... · waiting" while the request has no decision. */
export const calendarLeaveLabel = (leave: CalendarLeave) => `${leave.leave_type}${leavePartLabel(leave.part)}${leave.status === 'requested' ? ' · waiting' : ''}`;

/** What a cell says, line by line: the leave (one person's by name, a team's as counts), then the holiday and the weekly off. */
export function cellLines(day: LeaveCalendarDay, onePerson: boolean): { leave: string[]; note: string[] } {
  const leave = onePerson
    ? (day.leave ? [calendarLeaveLabel(day.leave)] : [])
    : [...(day.on_leave > 0 ? [`${day.on_leave} on leave`] : []), ...(day.waiting > 0 ? [`${day.waiting} waiting`] : [])];
  return { leave, note: [...day.holidays, ...(day.weekly_off ? ['Weekly off'] : [])] };
}
