import type { Option } from '@/components/common/form-field/fields/Types';
import type { CompanyLeave } from '../types/companyLeave.types';

export const WEEKDAY_OPTIONS: Option[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((label, index) => ({ label, value: String(index + 1) }));
export const WEEK_OF_MONTH_OPTIONS: Option[] = [
  { label: 'Every week', value: '' }, { label: '1st', value: '1' }, { label: '2nd', value: '2' }, { label: '3rd', value: '3' }, { label: '4th', value: '4' }, { label: '5th', value: '5' },
];

/** "Every Sunday", "2nd Saturday": how a weekly off reads in the list. */
export function describeWeeklyOff(rule: Pick<CompanyLeave, 'weekday' | 'week_of_month'>): string {
  const weekday = WEEKDAY_OPTIONS.find((option) => option.value === String(rule.weekday))?.label ?? '';
  const ordinal = WEEK_OF_MONTH_OPTIONS.find((option) => option.value === String(rule.week_of_month ?? ''))?.label;
  return rule.week_of_month ? `${ordinal} ${weekday}` : `Every ${weekday}`;
}
