/**
 * Date rules the leave module shares (dates are `YYYY-MM-DD` strings; no time zones are involved).
 * Leave day counting, the leave dashboard and the balance jobs use these instead of repeating the rules.
 */

export interface WeeklyOffRule { weekday: number; week_of_month: number | null }
export interface HolidayDates { start_date: string; end_date: string; is_recurring: boolean }

const MS_PER_DAY = 86_400_000;
const toUtc = (date: string) => new Date(`${date}T00:00:00Z`);
const format = (instant: Date) => instant.toISOString().slice(0, 10);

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
