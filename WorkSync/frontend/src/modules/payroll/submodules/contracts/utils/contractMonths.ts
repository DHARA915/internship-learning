const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthName = (date: string) => `${MONTH_NAMES[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
const daysIn = (date: string) => new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)), 0)).getUTCDate();
const ordinal = (day: number) => `${day}${day % 10 === 1 && day !== 11 ? 'st' : day % 10 === 2 && day !== 12 ? 'nd' : day % 10 === 3 && day !== 13 ? 'rd' : 'th'}`;

/** Calendar months from the start month to the end month, both included ("2027-01-15" to "2027-03-02" = 3). */
export const monthsBetween = (start: string, end: string) => (Number(end.slice(0, 4)) - Number(start.slice(0, 4))) * 12 + Number(end.slice(5, 7)) - Number(start.slice(5, 7)) + 1;

const PAYSLIP_RULE = 'A payslip is made for each month once it is over; a month the contract covers only in part is paid for the days inside it.';

/**
 * What a contract's dates mean for payslips, in words, shown under the date fields (nothing until the start is a date and the end is not before it).
 * No end date = it renews every month until you end it; an end date = one payslip for each month it touches, the first and last paid for the days inside the contract.
 */
export function coverageNote(start: string, end: string): string | null {
  if (!start || (end && end < start)) return null;
  const startDay = Number(start.slice(8, 10));
  if (!end) {
    return `Starts ${monthName(start)}${startDay > 1 ? ` on the ${ordinal(startDay)}` : ''} and renews every month until you end it. ${PAYSLIP_RULE}`;
  }
  const endDay = Number(end.slice(8, 10));
  const months = monthsBetween(start, end);
  if (months === 1) {
    const whole = startDay === 1 && endDay === daysIn(end);
    return `Covers 1 month (${monthName(start)}${whole ? '' : `, the ${ordinal(startDay)} to the ${ordinal(endDay)}`}). ${PAYSLIP_RULE}`;
  }
  const first = startDay > 1 ? ` from the ${ordinal(startDay)}` : '';
  const last = endDay < daysIn(end) ? ` until the ${ordinal(endDay)}` : '';
  return `Covers ${months} months (${monthName(start)}${first} to ${monthName(end)}${last}). ${PAYSLIP_RULE}`;
}
