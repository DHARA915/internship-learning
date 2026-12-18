const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** "2026-11-01" or "2026-11" → "November 2026". */
export const monthLabel = (value: string) => {
  const [year, month] = value.split('-').map(Number);
  return year && month ? `${MONTH_NAMES[month - 1]} ${year}` : value;
};

/** The finished months a payslip can be made for, newest first ("2026-11" ...): the current month is not finished, so the list starts with the one before it. */
export function finishedMonths(count: number, now: Date = new Date()): { value: string; label: string }[] {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1 - index, 1));
    const value = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    return { value, label: monthLabel(value) };
  });
}

/** "5 h 30 m" for overtime minutes. */
export const hoursLabel = (minutes: number) => `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} m`;

/** "16 h" or "1 h 30 m": hours without a trailing "0 m". */
export const hoursShort = (minutes: number) => (minutes % 60 === 0 ? `${minutes / 60} h` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} m`);

/** A day count such as 4 or 2.5. */
export const dayCount = (value: number) => (Number.isInteger(value) ? String(value) : value.toFixed(1));
