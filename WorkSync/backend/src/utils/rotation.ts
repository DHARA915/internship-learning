/**
 * Rotation maths for Rotating Shift / Rotating Work Type assignments. Everything is derived from the assignment's own
 * settings (start date, based on, rotate value) and the number of steps, so nothing is stored that could go stale:
 *  - after:   switch every N days from the start date
 *  - weekend: switch on the chosen weekday (first one after the start date, then weekly)
 *  - monthly: switch on the chosen day of the month (1-31, or 'last'; short months switch on their last day)
 * Dates are 'YYYY-MM-DD' strings; all maths is in UTC so the server's time zone never shifts a day.
 */
export type BasedOn = 'after' | 'weekend' | 'monthly';
export const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'] as const;

export interface RotationRule { start_date: string; based_on: BasedOn; rotate_after_days: number | null; rotate_every: string | null }

const toDate = (date: string) => new Date(`${date.slice(0, 10)}T00:00:00Z`);
const fromDate = (date: Date) => date.toISOString().slice(0, 10);
export const addDays = (date: string, count: number) => fromDate(new Date(toDate(date).getTime() + count * 86_400_000));
const daysBetween = (first: string, second: string) => Math.round((toDate(second).getTime() - toDate(first).getTime()) / 86_400_000);
export const weekdayOf = (date: string) => WEEKDAYS[toDate(date).getUTCDay()]!;

/** The day of `month` (0-based, any year) a monthly rule switches on. */
function monthDay(year: number, month: number, every: string) {
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return every === 'last' ? last : Math.min(Number(every), last);
}

/** The first switch date strictly after `after` (which is never before the start date). */
export function nextSwitchAfter(rule: RotationRule, after: string): string {
  const from = after < rule.start_date ? rule.start_date : after;
  if (rule.based_on === 'after') {
    const count = rule.rotate_after_days ?? 1;
    const key = Math.floor(daysBetween(rule.start_date, from) / count) + 1;
    return addDays(rule.start_date, key * count);
  }
  if (rule.based_on === 'weekend') {
    const target = WEEKDAYS.indexOf((rule.rotate_every ?? 'saturday') as (typeof WEEKDAYS)[number]);
    const ahead = (target - toDate(from).getUTCDay() + 7) % 7 || 7;
    return addDays(from, ahead);
  }
  const every = rule.rotate_every ?? '1';
  const date = toDate(from);
  let year = date.getUTCFullYear(), month = date.getUTCMonth();
  for (let index = 0; index < 14; index += 1) {
    const candidate = fromDate(new Date(Date.UTC(year, month, monthDay(year, month, every))));
    if (candidate > from) return candidate;
    month += 1;
    if (month > 11) { month = 0; year += 1; }
  }
  return addDays(from, 31);
}

/** How many times the rotation has switched by `date` (the start date itself is step 0). */
export function switchesBy(rule: RotationRule, date: string): number {
  if (date <= rule.start_date) return 0;
  if (rule.based_on === 'after') return Math.floor(daysBetween(rule.start_date, date) / (rule.rotate_after_days ?? 1));
  let count = 0, cursor = rule.start_date;
  for (;;) {
    cursor = nextSwitchAfter(rule, cursor);
    if (cursor > date) return count;
    count += 1;
  }
}

/** Index into the rotation's steps for `date`. */
export const stepIndexOn = (rule: RotationRule, date: string, steps: number) => (steps ? switchesBy(rule, date) % steps : 0);

/** Human text for the Rotate column: "Rotate after 7 days", "Rotate every Saturday", "Rotate every 5th of the month". */
export function describeRule(rule: Pick<RotationRule, 'based_on' | 'rotate_after_days' | 'rotate_every'>): string {
  if (rule.based_on === 'after') return `Rotate after ${rule.rotate_after_days} day${rule.rotate_after_days === 1 ? '' : 's'}`;
  if (rule.based_on === 'weekend') return `Rotate every ${(rule.rotate_every ?? '').replace(/^./, (item) => item.toUpperCase())}`;
  if (rule.rotate_every === 'last') return 'Rotate on the last day of every month';
  const parsed = Number(rule.rotate_every);
  const suffix = parsed % 10 === 1 && parsed !== 11 ? 'st' : parsed % 10 === 2 && parsed !== 12 ? 'nd' : parsed % 10 === 3 && parsed !== 13 ? 'rd' : 'th';
  return `Rotate on the ${parsed}${suffix} of every month`;
}
