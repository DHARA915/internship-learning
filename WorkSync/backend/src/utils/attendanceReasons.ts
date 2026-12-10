/**
 * Why a day is Pending (not Confirmed). One place, so the list, the request dialog and the approver's view always say the same thing.
 * A running day is not Pending, it is still Working. A Confirmed day has no reasons.
 */
export type PendingReasonCode = 'closed_automatically' | 'late' | 'early_out' | 'short' | 'changed_by_hand' | 'request_waiting' | 'not_reviewed';
export interface PendingReason { code: PendingReasonCode; label: string }

export interface DayFacts {
  clock_status: string; is_validated: boolean; late_minutes: number; early_out_minutes: number; short_minutes: number;
  /** clock = only the employee's own punches; request / manual = changed by hand. */
  source: string; request_waiting: boolean;
}

/** A length of time in words ("57 min", "1 h 15 min"), so a sentence never leaves it unclear whether 00:57 is minutes or seconds. */
const hm = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`);

export function pendingReasons(day: DayFacts): PendingReason[] {
  if (day.is_validated || day.clock_status === 'working') return [];
  const reasons: PendingReason[] = [];
  if (day.clock_status === 'auto_closed') reasons.push({ code: 'closed_automatically', label: 'Nobody checked out, so the system closed the day' });
  if (day.late_minutes > 0) reasons.push({ code: 'late', label: `Late check-in by ${hm(day.late_minutes)}` });
  if (day.early_out_minutes > 0) reasons.push({ code: 'early_out', label: `Left ${hm(day.early_out_minutes)} before the shift ended` });
  if (day.short_minutes > 0) reasons.push({ code: 'short', label: `Worked ${hm(day.short_minutes)} less than the shift's minimum` });
  if (day.source !== 'clock') reasons.push({ code: 'changed_by_hand', label: 'The times were changed by a request or by HR' });
  if (day.request_waiting) reasons.push({ code: 'request_waiting', label: 'A request for this day is waiting for a decision' });
  // Nothing above (for example the day reopened and closed again, or it predates the rules): it simply has not been reviewed.
  if (!reasons.length) reasons.push({ code: 'not_reviewed', label: 'Waiting for a manager or HR to confirm it' });
  return reasons;
}
