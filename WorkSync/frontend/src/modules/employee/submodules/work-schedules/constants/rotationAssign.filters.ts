import type { FilterSection } from '@/components/common/FilterDrawer';
import type { EmployeeLookups } from '@/modules/employee';
import type { RotationAssign, RotationKind, RotationOptions } from '../types/rotationAssign.types';
import { BASED_ON, BASED_ON_LABEL, ROTATION_CONFIG } from './rotationAssign.config';

const opts = (list?: { id: number; name: string }[]) => (list ?? []).map((item) => ({ value: String(item.id), label: item.name }));

/** Horilla "Filter Rotating Shift Assigns": Name or Badge ID, the assignment, Work Info and Group By. */
export function rotationFilterSections(kind: RotationKind, lookups: EmployeeLookups | undefined, options: RotationOptions | undefined): FilterSection[] {
  const c = ROTATION_CONFIG[kind];
  const items = kind === 'shift' ? lookups?.shifts : lookups?.workTypes;
  return [
    { fields: [{ key: 'name_or_badge', label: 'Name or Badge ID', type: 'text', placeholder: 'Name or Badge ID' }] },
    {
      title: c.title.replace(/s$/, ''), defaultOpen: true, fields: [
        { key: 'employee_id', label: 'Employee', type: 'multiselect', options: opts(lookups?.managers) },
        { key: 'rotation_id', label: c.rotationLabel, type: 'multiselect', options: opts(options?.rotations) },
        { key: 'current_item_id', label: c.currentLabel, type: 'multiselect', options: opts(items) },
        { key: 'next_item_id', label: c.nextLabel, type: 'multiselect', options: opts(items) },
        { key: 'based_on', label: 'Based On', type: 'select', options: BASED_ON },
        { key: 'next_switch_from', toKey: 'next_switch_to', label: 'Next Switch', type: 'dateRange' },
      ],
    },
    {
      title: 'Work Info', fields: [
        { key: 'company_id', label: 'Company', type: 'select', options: opts(lookups?.companies) },
        { key: 'department_id', label: 'Department', type: 'select', options: opts(lookups?.departments) },
        { key: 'job_position_id', label: 'Job Position', type: 'select', options: (d) => opts(lookups?.jobPositions.filter((jobPosition) => !d.department_id || String(jobPosition.department_id) === d.department_id)) },
        { key: 'job_role_id', label: 'Job Role', type: 'select', options: (d) => opts(lookups?.jobRoles.filter((jobRole) => !d.job_position_id || String(jobRole.job_position_id) === d.job_position_id)) },
        { key: 'shift_id', label: 'Shift', type: 'select', options: opts(lookups?.shifts) },
        { key: 'work_type_id', label: 'Work Type', type: 'select', options: opts(lookups?.workTypes) },
        { key: 'reporting_manager_id', label: 'Reporting Manager', type: 'select', options: opts(lookups?.managers) },
      ],
    },
    { title: 'Group By', fields: [{ key: 'group_by', label: 'Group By', type: 'select', options: Object.entries(GROUP_BY).map(([value, currentValue]) => ({ value, label: currentValue.label })) }] },
  ];
}

/** Group By (applied in the browser, like Horilla's list grouping). */
export const GROUP_BY: Record<string, { label: string; of: (r: RotationAssign) => string }> = {
  employee: { label: 'Employee', of: (r) => r.employee.name },
  rotation: { label: 'Rotating', of: (r) => r.rotation.name },
  based_on: { label: 'Based on', of: (r) => BASED_ON_LABEL[r.based_on] },
  department: { label: 'Department', of: (r) => r.employee.department ?? 'None' },
  job_position: { label: 'Job Position', of: (r) => r.employee.job_position ?? 'None' },
};
