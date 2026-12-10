import type { Option } from '@/components/common/form-field/fields/Types';
import type { CompanyLeave, LeaveType } from './leave.types';

export const WEEKDAY_OPTIONS: Option[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((label, index) => ({ label, value: String(index + 1) }));
export const WEEK_OF_MONTH_OPTIONS: Option[] = [
  { label: 'Every week', value: '' }, { label: '1st', value: '1' }, { label: '2nd', value: '2' }, { label: '3rd', value: '3' }, { label: '4th', value: '4' }, { label: '5th', value: '5' },
];
export const MONTH_OPTIONS: Option[] = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  .map((label, index) => ({ label, value: String(index + 1) }));
/** Reset days stop at 28 so every month has them. */
export const RESET_DAY_OPTIONS: Option[] = Array.from({ length: 28 }, (_, index) => ({ label: String(index + 1), value: String(index + 1) }));

export const PAYMENT_OPTIONS: Option[] = [{ label: 'Paid', value: 'paid' }, { label: 'Unpaid', value: 'unpaid' }];
export const RESET_OPTIONS: Option[] = [{ label: 'Never', value: 'none' }, { label: 'Every month', value: 'monthly' }, { label: 'Every year', value: 'yearly' }];
export const CARRYFORWARD_OPTIONS: Option[] = [
  { label: 'No carry forward', value: 'none' }, { label: 'Carry forward', value: 'carry' }, { label: 'Carry forward, then expire', value: 'carry_expire' },
];

/** "Every Sunday", "2nd Saturday": how a weekly off reads in the list. */
export function describeWeeklyOff(rule: Pick<CompanyLeave, 'weekday' | 'week_of_month'>): string {
  const weekday = WEEKDAY_OPTIONS.find((option) => option.value === String(rule.weekday))?.label ?? '';
  const ordinal = WEEK_OF_MONTH_OPTIONS.find((option) => option.value === String(rule.week_of_month ?? ''))?.label;
  return rule.week_of_month ? `${ordinal} ${weekday}` : `Every ${weekday}`;
}

/** "20 days", "0.5 day": a count of days. */
export const formatDays = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`;

/** When a leave type's balance resets, as a sentence: "Every year on 1 January". */
export function describeReset(leaveType: Pick<LeaveType, 'reset_period' | 'reset_month' | 'reset_day'>): string {
  if (leaveType.reset_period === 'none') return 'Never';
  if (leaveType.reset_period === 'monthly') return `Every month on day ${leaveType.reset_day ?? 1}`;
  const month = MONTH_OPTIONS.find((option) => option.value === String(leaveType.reset_month ?? 1))?.label ?? '';
  return `Every year on ${leaveType.reset_day ?? 1} ${month}`;
}

/** The years a holiday or period filter offers: last year to two years ahead. */
export const yearOptions = (today = new Date()): Option[] => [-1, 0, 1, 2].map((offset) => ({ label: String(today.getFullYear() + offset), value: String(today.getFullYear() + offset) }));

/** A form's per-field server errors (422) become the form's errors; anything else is shown as a toast by the caller. */
export const fieldErrors = (error: unknown): Record<string, string> => (error instanceof Error && 'errors' in error ? ((error as { errors: Record<string, string> }).errors ?? {}) : {});
