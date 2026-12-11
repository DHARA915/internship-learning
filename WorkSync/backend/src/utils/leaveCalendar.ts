/**
 * Date rules the leave module shares (dates are `YYYY-MM-DD` strings; no time zones are involved).
 * Leave day counting, the leave dashboard and the balance jobs use these instead of repeating the rules.
 */

export interface WeeklyOffRule { weekday: number; week_of_month: number | null }
export interface HolidayDates { start_date: string; end_date: string; is_recurring: boolean }

const MS_PER_DAY = 86_400_000;
const toUtc = (date: string) => new Date(`${date}T00:00:00Z`);
const format = (instant: Date) => instant.toISOString().slice(0, 10);

/** Weekday names by ISO weekday (index 1 = Monday ... 7 = Sunday). */
export const WEEKDAY_NAMES = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export const isoWeekday = (date: string): number => toUtc(date).getUTCDay() || 7;

/** Which occurrence of its weekday the date is within its month (1 to 5): the 1st to 7th is the 1st, the 8th to 14th the 2nd ... */
export const weekOfMonth = (date: string): number => Math.ceil(toUtc(date).getUTCDate() / 7);

/** True when a weekly off applies: every such weekday, or only the chosen occurrence of it in the month. */
export const isWeeklyOff = (date: string, rules: readonly WeeklyOffRule[]): boolean => {
  const weekday = isoWeekday(date);
  const occurrence = weekOfMonth(date);
  return rules.some((rule) => rule.weekday === weekday && (rule.week_of_month === null || rule.week_of_month === occurrence));
};

/**
 * True when the date falls in the holiday. A recurring holiday repeats every year on the same month and day (it may run across the new year,
 * for example 30 December to 2 January).
 */
export const isHolidayOn = (date: string, holiday: HolidayDates): boolean => {
  if (!holiday.is_recurring) return date >= holiday.start_date && date <= holiday.end_date;
  const monthDay = date.slice(5);
  const [start, end] = [holiday.start_date.slice(5), holiday.end_date.slice(5)];
  // The leap day only counts in leap years; a recurring 29 February holiday is kept on 28 February in other years.
  return start <= end ? monthDay >= start && monthDay <= end : monthDay >= start || monthDay <= end;
};

/** Every date from `from` to `to`, both included (empty when `to` is before `from`). */
export const eachDate = (from: string, to: string): string[] => {
  const dates: string[] = [];
  for (let time = toUtc(from).getTime(); time <= toUtc(to).getTime(); time += MS_PER_DAY) dates.push(format(new Date(time)));
  return dates;
};

/** True when two inclusive date ranges share at least one day (a restricted period against a leave request). */
export const rangesOverlap = (first: { start: string; end: string }, second: { start: string; end: string }): boolean => first.start <= second.end && second.start <= first.end;

/** Which part of a day a leave takes: the whole day, the morning only, or the afternoon only. */
export type Breakdown = 'full' | 'first_half' | 'second_half';
/** A leave's dates. A one-day span uses the start breakdown; a longer one uses it for its first day and the end breakdown for its last. */
export interface LeaveSpan { start: string; end: string; startBreakdown: Breakdown; endBreakdown: Breakdown }
type Slot = 'AM' | 'PM';

const SLOTS: Record<Breakdown, Slot[]> = { full: ['AM', 'PM'], first_half: ['AM'], second_half: ['PM'] };

/** The parts of `date` the span takes (none when the date is outside it). */
const slotsOn = (span: LeaveSpan, date: string): Slot[] => {
  if (date < span.start || date > span.end) return [];
  if (span.start === span.end) return SLOTS[span.startBreakdown];
  if (date === span.start) return SLOTS[span.startBreakdown];
  if (date === span.end) return SLOTS[span.endBreakdown];
  return SLOTS.full;
};

/** Which part of `date` the span takes (null when the date is outside it): the whole day, the morning or the afternoon. */
export const partOn = (span: LeaveSpan, date: string): Breakdown | null => {
  const slots = slotsOn(span, date);
  if (!slots.length) return null;
  return slots.length === 2 ? 'full' : slots[0] === 'AM' ? 'first_half' : 'second_half';
};

/**
 * The leave days a span counts: every date takes 1 (or 0.5 for a half day), except the dates the caller says are not working days
 * (weekly offs and holidays, when the leave type skips them).
 */
export const countLeaveDays = (span: LeaveSpan, isNonWorking: (date: string) => boolean): number =>
  eachDate(span.start, span.end).reduce((total, date) => (isNonWorking(date) ? total : total + slotsOn(span, date).length / 2), 0);

/** The leave days a span counts in each calendar month ("2026-12" → 1.5), with the same rules as `countLeaveDays`. */
export const countLeaveDaysByMonth = (span: LeaveSpan, isNonWorking: (date: string) => boolean): Map<string, number> => {
  const months = new Map<string, number>();
  for (const date of eachDate(span.start, span.end)) {
    if (isNonWorking(date)) continue;
    const month = date.slice(0, 7);
    months.set(month, (months.get(month) ?? 0) + slotsOn(span, date).length / 2);
  }
  return months;
};

/** The first and last date of a "YYYY-MM" month. */
export const monthRange = (month: string): { start: string; end: string } => {
  const [year, number] = month.split('-').map(Number) as [number, number];
  return { start: `${month}-01`, end: format(new Date(Date.UTC(year, number, 0))) };
};

/** The date `count` months after `date`; a day that does not exist in that month (31st → 30th, 29 Feb) becomes the month's last day. */
export const addMonths = (date: string, count: number): string => {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const lastDay = new Date(Date.UTC(year, month - 1 + count + 1, 0)).getUTCDate();
  return format(new Date(Date.UTC(year, month - 1 + count, Math.min(day, lastDay))));
};

/** True when two spans take the same part of any day (a morning leave and an afternoon leave on one day do not clash). */
export const spansConflict = (first: LeaveSpan, second: LeaveSpan): boolean =>
  eachDate(first.start > second.start ? first.start : second.start, first.end < second.end ? first.end : second.end)
    .some((date) => slotsOn(first, date).some((slot) => slotsOn(second, date).includes(slot)));

/** The date `count` days after (or, negative, before) `date`. */
export const addDays = (date: string, count: number): string => format(new Date(toUtc(date).getTime() + count * MS_PER_DAY));
