/** Month arithmetic on "YYYY-MM" and "YYYY-MM-DD" strings (UTC, so the browser's time zone never moves a day). */
const pad = (value: number) => String(value).padStart(2, '0');
const parse = (month: string) => { const [year, monthNumber] = month.split('-').map(Number) as [number, number]; return { year, monthIndex: monthNumber - 1 }; };

export const currentMonth = (now = new Date()) => `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;

export function shiftMonth(month: string, delta: number): string {
  const { year, monthIndex } = parse(month);
  const moved = new Date(Date.UTC(year, monthIndex + delta, 1));
  return `${moved.getUTCFullYear()}-${pad(moved.getUTCMonth() + 1)}`;
}

/** "2026-12" → "December 2026". */
export function monthTitle(month: string): string {
  const { year, monthIndex } = parse(month);
  return new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, monthIndex, 1)));
}
