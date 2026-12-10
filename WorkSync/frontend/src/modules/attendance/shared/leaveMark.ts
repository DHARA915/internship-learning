/** Approved leave on a day, as Attendance shows it (Attendance reads it from Leave; the server sends it with the day). */
export type LeavePart = 'full' | 'first_half' | 'second_half';
export interface LeaveMark { leave_type: string; payment: 'paid' | 'unpaid'; part: LeavePart }

const PART_LABEL: Record<LeavePart, string> = { full: '', first_half: ' (First Half)', second_half: ' (Second Half)' };

/** "Annual Leave", or "Annual Leave (First Half)" when only part of the day is leave. */
export const leaveMarkLabel = (mark: LeaveMark) => `${mark.leave_type}${PART_LABEL[mark.part]}`;
