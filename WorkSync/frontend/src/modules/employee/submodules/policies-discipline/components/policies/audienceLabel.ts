import type { PolicyListItem } from '../../types/policy.types';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Short audience summary for HR: "All employees", "2 departments · 1 job position · 3 employees", or null when nobody is picked. */
export function audienceLabel(p: Pick<PolicyListItem, 'is_visible_to_all' | 'employee_count' | 'department_count' | 'job_position_count'>) {
  if (p.is_visible_to_all) return 'All employees';
  const parts = [
    p.department_count ? plural(p.department_count, 'department') : '',
    p.job_position_count ? plural(p.job_position_count, 'job position') : '',
    p.employee_count ? plural(p.employee_count, 'employee') : '',
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}
