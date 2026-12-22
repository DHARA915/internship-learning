const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 86_400_000;
const utc = (date: string) => new Date(`${date.slice(0, 10)}T00:00:00Z`).getTime();

/** Whole money amounts, grouped like the Payroll pages (which show no currency sign either). */
export const wholeMoney = (amount: number) => new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 }).format(amount);
/** The charts have room for four digits: bigger amounts are drawn in thousands, and `note` says so. */
export function chartMoney(amounts: number[]) {
  const thousands = Math.max(0, ...amounts) >= 10_000;
  return { scale: (amount: number) => (thousands ? Math.round(amount / 100) / 10 : Math.round(amount)), note: thousands ? ' · in thousands' : '' };
}
export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
/** "2026-11" or "2026-11-01" → "Nov 2026". */
export const monthLabel = (month: string) => `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;

export const addDays = (date: string, count: number) => new Date(utc(date) + count * DAY_MS).toISOString().slice(0, 10);
export function daysLeftLabel(today: string, date: string) {
  const days = Math.round((utc(date) - utc(today)) / DAY_MS);
  if (days <= 0) return 'Today';
  return days === 1 ? 'Tomorrow' : `In ${days} days`;
}

/** Twelve rows, January to December: the months the server left out (nothing happened) are `empty`. */
export const byMonth = <Values extends object>(rows: (Values & { month: number })[], empty: Values) =>
  MONTHS.map((label, index) => ({ ...empty, ...rows.find((row) => row.month === index + 1), month: label }));
