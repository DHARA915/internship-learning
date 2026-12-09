import { env } from '../config/env.js';

/** The company's time zone: attendance days, shift times and lateness are judged in it. Punches are stored in UTC. */
export const COMPANY_TIMEZONE = env.COMPANY_TIMEZONE || Intl.DateTimeFormat().resolvedOptions().timeZone;

const formatters = new Map<string, Intl.DateTimeFormat>();
function partsIn(instant: Date, timeZone: string) {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    formatters.set(timeZone, formatter);
  }
  const parts = Object.fromEntries(formatter.formatToParts(instant).map((part) => [part.type, part.value]));
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day), hour: Number(parts.hour), minute: Number(parts.minute), second: Number(parts.second) };
}

/** How far the zone is ahead of UTC at `instant`, in milliseconds. */
function offsetAt(instant: Date, timeZone: string): number {
  const wall = partsIn(instant, timeZone);
  return Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second) - Math.floor(instant.getTime() / 1000) * 1000;
}

/** The calendar day (YYYY-MM-DD) an instant falls on in the company's time zone. */
export function dayOf(instant: Date, timeZone = COMPANY_TIMEZONE): string {
  const wall = partsIn(instant, timeZone);
  return `${wall.year}-${String(wall.month).padStart(2, '0')}-${String(wall.day).padStart(2, '0')}`;
}

/** The company-zone calendar day and clock time (HH:MM:SS) of an instant, e.g. { date: '2026-12-09', time: '14:05:32' }. */
export function partsOf(instant: Date, timeZone = COMPANY_TIMEZONE): { date: string; time: string } {
  const wall = partsIn(instant, timeZone);
  const pad = (value: number) => String(value).padStart(2, '0');
  return { date: dayOf(instant, timeZone), time: `${pad(wall.hour)}:${pad(wall.minute)}:${pad(wall.second)}` };
}

/** Today in the company's time zone. */
export const companyToday = (now = new Date()) => dayOf(now);

/** The instant a wall-clock time (`YYYY-MM-DD` + `HH:MM[:SS]`) happens at in the zone. Handles daylight-saving changes. */
export function instantAt(date: string, time: string, timeZone = COMPANY_TIMEZONE): Date {
  const [year, month, day] = date.slice(0, 10).split('-').map(Number) as [number, number, number];
  const [hour = 0, minute = 0, second = 0] = time.split(':').map(Number);
  const wallAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  let instant = new Date(wallAsUtc - offsetAt(new Date(wallAsUtc), timeZone));
  // The offset can differ at the corrected instant (daylight-saving boundary): settle once more.
  const settled = new Date(wallAsUtc - offsetAt(instant, timeZone));
  if (settled.getTime() !== instant.getTime()) instant = settled;
  return instant;
}

const MOMENT = new Intl.DateTimeFormat('en-GB', { timeZone: COMPANY_TIMEZONE, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
/** "9 Dec, 14:05": an instant in the company's time zone, for messages. */
export const formatMoment = (instant: Date) => MOMENT.format(instant);
