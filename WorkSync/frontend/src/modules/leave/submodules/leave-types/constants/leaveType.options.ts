import type { Option } from '@/components/common/form-field/fields/Types';
import type { LeaveType } from '../types/leaveType.types';

export const MONTH_OPTIONS: Option[] = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  .map((label, index) => ({ label, value: String(index + 1) }));
/** Reset days stop at 28 so every month has them. */
export const RESET_DAY_OPTIONS: Option[] = Array.from({ length: 28 }, (_, index) => ({ label: String(index + 1), value: String(index + 1) }));

export const PAYMENT_OPTIONS: Option[] = [{ label: 'Paid', value: 'paid' }, { label: 'Unpaid', value: 'unpaid' }];
export const RESET_OPTIONS: Option[] = [{ label: 'Never', value: 'none' }, { label: 'Every month', value: 'monthly' }, { label: 'Every year', value: 'yearly' }];
export const GENDER_OPTIONS: Option[] = [{ label: 'Everyone', value: 'all' }, { label: 'Women only', value: 'female' }, { label: 'Men only', value: 'male' }];
export const CARRYFORWARD_OPTIONS: Option[] = [
  { label: 'No carry forward', value: 'none' }, { label: 'Carry forward', value: 'carry' }, { label: 'Carry forward, then expire', value: 'carry_expire' },
];

/** When a request needs an attachment: never, always, or only when the leave is longer than a number of days. */
export const ATTACHMENT_OPTIONS: Option[] = [
  { label: 'Not needed', value: 'none' }, { label: 'Always needed', value: 'always' }, { label: 'Only for long leave', value: 'after' },
];

/** Who can take the type, as a sentence. */
export const describeEligibility = (leaveType: Pick<LeaveType, 'eligible_gender'>) => GENDER_OPTIONS.find((option) => option.value === leaveType.eligible_gender)?.label ?? 'Everyone';

/** When a leave type's balance resets, as a sentence: "Every year on 1 January". */
export function describeReset(leaveType: Pick<LeaveType, 'reset_period' | 'reset_month' | 'reset_day'>): string {
  if (leaveType.reset_period === 'none') return 'Never';
  if (leaveType.reset_period === 'monthly') return `Every month on day ${leaveType.reset_day ?? 1}`;
  const month = MONTH_OPTIONS.find((option) => option.value === String(leaveType.reset_month ?? 1))?.label ?? '';
  return `Every year on ${leaveType.reset_day ?? 1} ${month}`;
}
