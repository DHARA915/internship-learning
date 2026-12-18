const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthName = (date: string) => `${MONTH_NAMES[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;

/** Whole months from the start month to the end month, both included ("2027-01-01" to "2027-03-31" = 3). */
export const monthsBetween = (start: string, end: string) => (Number(end.slice(0, 4)) - Number(start.slice(0, 4))) * 12 + Number(end.slice(5, 7)) - Number(start.slice(5, 7)) + 1;

/**
 * What a contract's dates mean for payslips, in words, shown under the date fields: nothing until the dates are valid whole months;
 * no end date = it renews every month; an end date = one payslip for each month it covers, once that month is over.
 */
export function coverageNote(start: string, end: string): string | null {
  if (!start || start.slice(8) !== '01') return null;
  if (!end) return `Starts ${monthName(start)} and renews every month until you end it. A payslip is made for each month once it is over.`;
  const lastDay = new Date(Date.UTC(Number(end.slice(0, 4)), Number(end.slice(5, 7)), 0)).getUTCDate();
  if (Number(end.slice(8)) !== lastDay || end < start) return null;
  const months = monthsBetween(start, end);
  return `Covers ${months} ${months === 1 ? 'month' : 'months'} (${monthName(start)}${months > 1 ? ` to ${monthName(end)}` : ''}). A payslip is made for each month once it is over.`;
}
