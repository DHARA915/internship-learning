import type { DayShift } from '../submodules/attendances/types/attendance.types';

/** The text of a day's shift for the common `Badge` ("Morning Shift · 09:00–18:00"; "No shift" when the day has none). */
export function shiftLabel(shift: DayShift | null | undefined): string {
  if (!shift) return 'No shift';
  const hours = shift.start_time && shift.end_time ? ` · ${shift.start_time}–${shift.end_time}` : '';
  return `${shift.name}${hours}`;
}
