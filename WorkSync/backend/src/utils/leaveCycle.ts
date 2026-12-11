export interface ResetRule { reset_period: 'none' | 'monthly' | 'yearly'; reset_month: number | null; reset_day: number | null }

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * The date a leave type's balance last reset, on or before `today` (null when it never resets).
 * Yearly: every year on reset_month / reset_day (default 1 January). Monthly: every month on reset_day (default the 1st).
 */
export function latestResetDate(rule: ResetRule, today: string): string | null {
  if (rule.reset_period === 'none') return null;
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const day = rule.reset_day ?? 1;
  if (rule.reset_period === 'yearly') {
    const resetMonth = rule.reset_month ?? 1;
    const thisYear = `${year}-${pad(resetMonth)}-${pad(day)}`;
    return thisYear <= today ? thisYear : `${year - 1}-${pad(resetMonth)}-${pad(day)}`;
  }
  const thisMonth = `${year}-${pad(month)}-${pad(day)}`;
  if (thisMonth <= today) return thisMonth;
  return month === 1 ? `${year - 1}-12-${pad(day)}` : `${year}-${pad(month - 1)}-${pad(day)}`;
}

/** `date` plus whole months (the day is kept, or the last day of a shorter month). */
export function addMonths(date: string, months: number): string {
  const total = Number(date.slice(0, 4)) * 12 + (Number(date.slice(5, 7)) - 1) + months;
  const year = Math.floor(total / 12);
  const month = (total % 12) + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${pad(month)}-${pad(Math.min(Number(date.slice(8, 10)), lastDay))}`;
}
