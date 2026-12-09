import { summarizeDay, type DaySummary, type ShiftDay } from '../utils/attendanceEngine.js';
import { instantAt } from '../utils/companyTime.js';
import { addDays } from '../utils/rotation.js';

/**
 * Demo check-ins and check-outs for one employee on one day (used by the attendance seeder). Pure and repeatable:
 * the same employee and date always give the same day, so the demo data looks the same on every machine.
 *
 * Most days are on time; the rest are late, left early, stayed late, short, or absent (no row). Many days have a lunch
 * break (two sessions). A "forgot" day is closed by the hourly job at the end of the day, like in real life.
 */
export interface DemoShiftTimes { start_time: string; end_time: string; minimum_working_minutes: number; is_night_shift: boolean }

export interface DemoSession { checkIn: Date; checkOut: Date; source: 'clock' | 'auto' }

export interface DemoDay {
  sessions: DemoSession[];
  /** The shift to copy onto the day (null for a shift without a weekly schedule). */
  shift: ShiftDay | null;
  summary: DaySummary;
  clockStatus: 'closed' | 'auto_closed';
}

const MINUTE = 60_000;

/** A small repeatable random generator (mulberry32). */
function randomFrom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const seedOf = (employeeId: number, date: string) => employeeId * 100_003 + Number(date.replaceAll('-', ''));

/** Flexible-shift employees have no hours to judge: they work about 10:00 to 18:30. */
const FLEXIBLE_HOURS: DemoShiftTimes = { start_time: '10:00', end_time: '18:30', minimum_working_minutes: 0, is_night_shift: false };

export function buildDemoDay(input: { employeeId: number; date: string; times: DemoShiftTimes | null; graceMinutes: number; forgot?: boolean }): DemoDay | null {
  const random = randomFrom(seedOf(input.employeeId, input.date));
  const between = (low: number, high: number) => low + Math.floor(random() * (high - low + 1));
  const roll = random();
  if (roll < 0.06 && !input.forgot) return null; // absent

  const times = input.times ?? FLEXIBLE_HOURS;
  const start = instantAt(input.date, times.start_time);
  let end = instantAt(input.date, times.end_time);
  if (times.is_night_shift || end <= start) end = instantAt(addDays(input.date, 1), times.end_time);

  let inOffset = between(-12, 8);
  let outOffset = between(-4, 12);
  if (roll >= 0.76 && roll < 0.86) { inOffset = between(15, 55); outOffset = between(0, 15); } // late
  else if (roll >= 0.86 && roll < 0.92) { outOffset = -between(25, 95); } // left early
  else if (roll >= 0.92 && roll < 0.98) { outOffset = between(45, 130); } // stayed late
  else if (roll >= 0.98) { outOffset = -between(150, 200); } // short day

  const checkIn = new Date(start.getTime() + inOffset * MINUTE);
  let checkOut = new Date(end.getTime() + outOffset * MINUTE);

  const sessions: DemoSession[] = [];
  const length = (checkOut.getTime() - checkIn.getTime()) / MINUTE;
  // An ordinary day always has its break, sized so the day lands on the shift's minimum; other days vary.
  const normal = roll < 0.76 && times.minimum_working_minutes > 0;
  const hasBreak = length >= 300 && (normal || random() < (times.is_night_shift ? 0.5 : 0.9));
  if (hasBreak) {
    const breakLength = normal ? Math.min(90, Math.max(30, Math.round(length) - times.minimum_working_minutes)) : between(45, 70);
    const breakStart = new Date(checkIn.getTime() + (Math.floor(length / 2) + between(-20, 20)) * MINUTE);
    const breakEnd = new Date(breakStart.getTime() + breakLength * MINUTE);
    sessions.push({ checkIn, checkOut: breakStart, source: 'clock' }, { checkIn: breakEnd, checkOut, source: 'clock' });
  } else sessions.push({ checkIn, checkOut, source: 'clock' });

  let clockStatus: DemoDay['clockStatus'] = 'closed';
  if (input.forgot) {
    // Nobody checked out: the hourly job closed the last session at the end of the day.
    checkOut = instantAt(addDays(input.date, 1), '00:00');
    const last = sessions[sessions.length - 1]!;
    if (checkOut <= last.checkIn) checkOut = new Date(last.checkIn.getTime() + MINUTE);
    sessions[sessions.length - 1] = { ...last, checkOut, source: 'auto' };
    clockStatus = 'auto_closed';
  }

  const shift: ShiftDay | null = input.times ? { start, end, minimumMinutes: times.minimum_working_minutes, graceMinutes: input.graceMinutes } : null;
  return { sessions, shift, summary: summarizeDay(sessions, shift, checkOut), clockStatus };
}
