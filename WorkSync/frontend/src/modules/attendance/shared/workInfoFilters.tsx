import { Briefcase } from 'lucide-react';
import type { FilterSection } from '@/components/common/FilterDrawer';
import type { Option } from '@/types/common.types';
import type { ScopedLookups } from '@/modules/employee';
import { inDepartment } from '@/utils/people';

const opts = (list?: { id: number; name: string }[]): Option[] => (list ?? []).map((option) => ({ value: String(option.id), label: option.name }));

/**
 * The "Name or Badge ID" search and the Work Info filters every Attendance list shares. The Employee and Reporting Manager lists are only the
 * people the viewer's scope reaches (the lookups come from /api/lookups/people).
 */
export function workInfoSections(lookups: ScopedLookups | undefined): FilterSection[] {
  return [
    { fields: [{ key: 'name_or_badge', label: 'Name or Badge ID', type: 'text', placeholder: 'e.g. John, EMP0001, EMP0002' }] },
    {
      title: 'Work Info', icon: <Briefcase className="size-4" />, defaultOpen: true,
      fields: [
        { key: 'employee_id', label: 'Employee', type: 'select', placeholder: 'Search employee...', options: (filterValues) => opts(inDepartment(lookups?.employees, filterValues.department_id)) },
        { key: 'department_id', label: 'Department', type: 'select', options: opts(lookups?.departments) },
        { key: 'shift_id', label: 'Shift', type: 'select', options: opts(lookups?.shifts) },
        { key: 'reporting_manager_id', label: 'Reporting Manager', type: 'select', options: (filterValues) => opts(inDepartment(lookups?.managers, filterValues.department_id)) },
        { key: 'company_id', label: 'Company', type: 'select', options: opts(lookups?.companies) },
        { key: 'job_position_id', label: 'Job Position', type: 'select',
          options: (filterValues) => opts(lookups?.jobPositions.filter((jobPosition) => !filterValues.department_id || String(jobPosition.department_id) === filterValues.department_id)) },
        { key: 'work_type_id', label: 'Work Type', type: 'select', options: opts(lookups?.workTypes) },
      ],
    },
  ];
}

/**
 * On a team list ("Attendances", "Requests to Decide", "Team Log", "Team Calendar") the viewer's own days are never in the list, so the
 * viewer is not offered in the Employee filter either (choosing them could only give an empty list).
 */
export function lookupsForView(lookups: ScopedLookups | undefined, team: boolean, viewerId: number | null): ScopedLookups | undefined {
  if (!lookups || !team || viewerId === null) return lookups;
  return { ...lookups, employees: lookups.employees.filter((person) => person.id !== viewerId) };
}
