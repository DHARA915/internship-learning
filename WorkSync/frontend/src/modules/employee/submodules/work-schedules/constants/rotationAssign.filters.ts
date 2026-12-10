import type { FilterSection } from '@/components/common/FilterDrawer';
import type { ScopedLookups } from '@/modules/employee';
import type { RotationAssign, RotationKind, RotationOptions } from '../types/rotationAssign.types';
import { BASED_ON, BASED_ON_LABEL, ROTATION_CONFIG } from './rotationAssign.config';
import { inDepartment } from '@/utils/people';

const opts = (list?: { id: number; name: string }[]) => (list ?? []).map((item) => ({ value: String(item.id), label: item.name }));

/** Horilla "Filter Rotating Shift Assigns": Name or Badge ID, the assignment, Work Info and Group By. */
export function rotationFilterSections(kind: RotationKind, lookups: ScopedLookups | undefined, options: RotationOptions | undefined): FilterSection[] {
  const rotationConfig = ROTATION_CONFIG[kind];
  const items = kind === 'shift' ? lookups?.shifts : lookups?.workTypes;
  return [
    { fields: [{ key: 'name_or_badge', label: 'Name or Badge ID', type: 'text', placeholder: 'Name or Badge ID' }] },
    {
      title: rotationConfig.title.replace(/s$/, ''), defaultOpen: true, fields: [
        { key: 'employee_id', label: 'Employee', type: 'multiselect', options: opts(lookups?.employees) },
        { key: 'rotation_id', label: rotationConfig.rotationLabel, type: 'multiselect', options: opts(options?.rotations) },
        { key: 'current_item_id', label: rotationConfig.currentLabel, type: 'multiselect', options: opts(items) },
        { key: 'next_item_id', label: rotationConfig.nextLabel, type: 'multiselect', options: opts(items) },
        { key: 'based_on', label: 'Based On', type: 'select', options: BASED_ON },
        { key: 'next_switch_from', toKey: 'next_switch_to', label: 'Next Switch', type: 'dateRange' },
      ],
    },
    {
      title: 'Work Info', fields: [
        { key: 'company_id', label: 'Company', type: 'select', options: opts(lookups?.companies) },
        { key: 'department_id', label: 'Department', type: 'select', options: opts(lookups?.departments) },
        { key: 'job_position_id', label: 'Job Position', type: 'select', options: (filterValues) => opts(lookups?.jobPositions.filter((jobPosition) => !filterValues.department_id || String(jobPosition.department_id) === filterValues.department_id)) },
        { key: 'job_role_id', label: 'Job Role', type: 'select', options: (filterValues) => opts(lookups?.jobRoles.filter((jobRole) => !filterValues.job_position_id || String(jobRole.job_position_id) === filterValues.job_position_id)) },
        { key: 'shift_id', label: 'Shift', type: 'select', options: opts(lookups?.shifts) },
        { key: 'work_type_id', label: 'Work Type', type: 'select', options: opts(lookups?.workTypes) },
        { key: 'reporting_manager_id', label: 'Reporting Manager', type: 'select', options: (filterValues) => opts(inDepartment(lookups?.managers, filterValues.department_id)) },
      ],
    },
    { title: 'Group By', fields: [{ key: 'group_by', label: 'Group By', type: 'select', options: Object.entries(GROUP_BY).map(([value, currentValue]) => ({ value, label: currentValue.label })) }] },
  ];
}

/** Group By (applied in the browser, like Horilla's list grouping). */
export const GROUP_BY: Record<string, { label: string; of: (rotationAssign: RotationAssign) => string }> = {
  employee: { label: 'Employee', of: (rotationAssign) => rotationAssign.employee.name },
  rotation: { label: 'Rotating', of: (rotationAssign) => rotationAssign.rotation.name },
  based_on: { label: 'Based on', of: (rotationAssign) => BASED_ON_LABEL[rotationAssign.based_on] },
  department: { label: 'Department', of: (rotationAssign) => rotationAssign.employee.department ?? 'None' },
  job_position: { label: 'Job Position', of: (rotationAssign) => rotationAssign.employee.job_position ?? 'None' },
};
