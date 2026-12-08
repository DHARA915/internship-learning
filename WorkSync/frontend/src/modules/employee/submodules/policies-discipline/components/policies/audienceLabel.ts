import type { PolicyListItem } from '../../types/policy.types';

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

/** Short audience summary for HR: "All employees", "2 departments · 1 job position · 3 employees", or null when nobody is picked. */
export function audienceLabel(policyListItem: Pick<PolicyListItem, 'is_visible_to_all' | 'employee_count' | 'department_count' | 'job_position_count'>) {
  if (policyListItem.is_visible_to_all) return 'All employees';
  const parts = [
    policyListItem.department_count ? plural(policyListItem.department_count, 'department') : '',
    policyListItem.job_position_count ? plural(policyListItem.job_position_count, 'job position') : '',
    policyListItem.employee_count ? plural(policyListItem.employee_count, 'employee') : '',
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}
