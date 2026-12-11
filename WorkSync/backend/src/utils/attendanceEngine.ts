/**
 * Attendance maths: from a day's check-in / check-out pairs and the day's shift, work out the totals and flags.
 * Pure (no database, no clock): `now` is passed in, so the same input always gives the same answer and it is easy to test.
 *
 *  - worked   = the sum of every check-in → check-out pair (an open pair counts up to `now`).
 *  - break    = the gaps between one pair's check-out and the next pair's check-in.
 *  - late     = the first check-in is after the shift start + grace (at least 10 minutes: a few minutes late is on time).
 *  - early out= the last check-out is before the shift end - grace (same tolerance; only once the day is closed).
 *  - short    = the shift's minimum working time - worked, when more than 10 minutes (only once closed).
 *  - overtime = worked - the shift's minimum working time, once that is at least MIN_OVERTIME_MINUTES (only once closed; it still needs approval).
 * A day with no shift, or a shift with no minimum, gets no late / short / overtime.
 */
export interface ActivityPair { checkIn: Date; checkOut: Date | null }

export interface ShiftDay {
  start: Date;
  end: Date;
  minimumMinutes: number;
  graceMinutes: number;
}

/** The part of a day an approved leave takes. */
export type LeavePart = 'full' | 'first_half' | 'second_half';

/**
 * A day's shift snapshot once approved leave is taken into account: a half day moves the start (morning leave) or the end (afternoon leave) to the middle
 * of the shift and halves the minimum, so the half that is worked is judged as a whole day; a full day of leave is judged on nothing (no late, short or overtime).
 */
export function applyLeaveToShift<T extends { shift_start: Date | null; shift_end: Date | null; minimum_minutes: number }>(snapshot: T, part: LeavePart | null): T {
  if (!part || !snapshot.shift_start || !snapshot.shift_end) return snapshot;
  if (part === 'full') return { ...snapshot, shift_start: null, shift_end: null, minimum_minutes: 0 };
  const middle = new Date((snapshot.shift_start.getTime() + snapshot.shift_end.getTime()) / 2);
  return { ...snapshot, ...(part === 'first_half' ? { shift_start: middle } : { shift_end: middle }), minimum_minutes: Math.floor(snapshot.minimum_minutes / 2) };
}

export interface DaySummary {
  firstIn: Date | null;
  /** The last check-out; empty while a session is still running. */
  lastOut: Date | null;
  /** A session is running now. */
  isOpen: boolean;
  workedSeconds: number;
  workedMinutes: number;
  breakMinutes: number;
  lateMinutes: number;
  earlyOutMinutes: number;
  shortMinutes: number;
  overtimeMinutes: number;
}

const MINUTE = 60_000;
const wholeMinutes = (milliseconds: number) => Math.max(0, Math.floor(milliseconds / MINUTE));

export function summarizeDay(activities: ActivityPair[], shift: ShiftDay | null, now: Date): DaySummary {
  const pairs = [...activities].sort((first, second) => first.checkIn.getTime() - second.checkIn.getTime());
  const empty: DaySummary = {
    firstIn: null, lastOut: null, isOpen: false, workedSeconds: 0, workedMinutes: 0, breakMinutes: 0,
    lateMinutes: 0, earlyOutMinutes: 0, shortMinutes: 0, overtimeMinutes: 0,
  };
  if (!pairs.length) return empty;

  const last = pairs[pairs.length - 1]!;
  const isOpen = last.checkOut === null;
  let workedMilliseconds = 0;
  let breakMilliseconds = 0;
  pairs.forEach((pair, index) => {
    const end = pair.checkOut ?? now;
    workedMilliseconds += Math.max(0, end.getTime() - pair.checkIn.getTime());
    const previous = pairs[index - 1];
    if (previous?.checkOut) breakMilliseconds += Math.max(0, pair.checkIn.getTime() - previous.checkOut.getTime());
  });

  const firstIn = pairs[0]!.checkIn;
  const lastOut = isOpen ? null : last.checkOut;
  const workedMinutes = wholeMinutes(workedMilliseconds);
  const summary: DaySummary = {
    ...empty, firstIn, lastOut, isOpen, workedSeconds: Math.floor(workedMilliseconds / 1000), workedMinutes, breakMinutes: wholeMinutes(breakMilliseconds),
  };
  if (!shift) return summary;

  // A few minutes either way is not a problem: up to MINOR_MINUTES (or the shift's own grace, if larger) counts as on time.
  const grace = Math.max(shift.graceMinutes, MINOR_MINUTES) * MINUTE;
  if (firstIn.getTime() > shift.start.getTime() + grace) summary.lateMinutes = wholeMinutes(firstIn.getTime() - shift.start.getTime());
  if (isOpen) return summary;

  if (lastOut && lastOut.getTime() < shift.end.getTime() - grace) summary.earlyOutMinutes = wholeMinutes(shift.end.getTime() - lastOut.getTime());
  if (shift.minimumMinutes > 0) {
    const shortBy = Math.max(0, shift.minimumMinutes - workedMinutes);
    // Short uses the same tolerance as late / early out and Day Credit, so a day is never flagged Short and still credited a Full Day.
    summary.shortMinutes = shortBy > grace / MINUTE ? shortBy : 0;
    const extra = Math.max(0, workedMinutes - shift.minimumMinutes);
    summary.overtimeMinutes = extra >= MIN_OVERTIME_MINUTES ? extra : 0;
  }
  return summary;
}

/**
 * How much of a working day a closed day counts for, from the time actually worked (first check-in to last check-out, breaks taken out)
 * against the shift's minimum working time, as most attendance systems do it:
 *  - Full Day: the minimum, less the shift's grace minutes (the same tolerance late and early out already get);
 *  - Half Day: at least half of the minimum;
 *  - Absent: less than half.
 * A day with no shift minimum (no shift, or a day off) has no credit: there is nothing to measure it against.
 */
export type DayCredit = 'full' | 'half' | 'absent';
export const dayCredit = (workedMinutes: number, minimumMinutes: number, graceMinutes: number): DayCredit | null => {
  if (minimumMinutes <= 0) return null;
  if (workedMinutes >= minimumMinutes - Math.max(graceMinutes, MINOR_MINUTES)) return 'full';
  return workedMinutes * 2 >= minimumMinutes ? 'half' : 'absent';
};
/** What each credit is worth when days are added up (a Half Day is half a day). */
export const CREDIT_VALUE: Record<DayCredit, number> = { full: 1, half: 0.5, absent: 0 };

/** Hours and minutes as "8h 05m" (for messages and the log). */
export const formatDuration = (minutes: number) => `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;

/**
 * A day with nothing for a manager to review confirms itself the moment it closes: it ended normally (the employee checked out, nobody
 * closed it for them), it is the employee's own clock punches (not edited by hand or through a request), the employee was not late,
 * did not leave early and did not work short, and no request is waiting for that day. Overtime does not stop it: it only counts through
 * its own request.
 */
export function isCleanDay(summary: DaySummary, day: { closedNormally: boolean; clockOnly: boolean; requestWaiting: boolean }): boolean {
  return day.closedNormally && day.clockOnly && !day.requestWaiting && !summary.isOpen
    && summary.lateMinutes === 0 && summary.earlyOutMinutes === 0 && summary.shortMinutes === 0;
}

/**
 * The shortest check-in → check-out that counts as a real entry. A few seconds is a double click, not work, so it is refused
 * (at check-out, in requests and in HR edits). 5 minutes, or even 1, is a valid entry.
 */
export const MIN_SESSION_MINUTES = 1;
/** Extra time beyond the shift minimum only counts as overtime from this many minutes; less than that is just a few minutes over. */
export const MIN_OVERTIME_MINUTES = 30;
/** Late, early out and short by this many minutes or fewer is not counted: it is on time. */
export const MINOR_MINUTES = 10;
export const MIN_SESSION_MS = MIN_SESSION_MINUTES * 60_000;
