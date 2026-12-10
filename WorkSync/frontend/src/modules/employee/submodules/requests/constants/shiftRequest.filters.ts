import type { FilterSection } from '@/components/common/FilterDrawer';
import type { ScopedLookups } from '@/modules/employee';
import type { ShiftRequest } from '../types/shiftRequest.types';
import { STATUS_ORDER, STATUS_STYLE } from './shiftRequest.status';
import { inDepartment } from '@/utils/people';

const opts = (list?: { id: number; name: string }[]) => (list ?? []).map((item) => ({ value: String(item.id), label: item.name }));

/** Horilla shift request filter: Name or Badge ID, Work Info, Shift Request, Advanced and Group By. */
export function shiftRequestFilterSections(lookups: ScopedLookups | undefined): FilterSection[] {
  return [
    { fields: [{ key: 'name_or_badge', label: 'Name or Badge ID', type: 'text', placeholder: 'Name or Badge ID' }] },
    {
      title: 'Work Info', defaultOpen: true, fields: [
        { key: 'employee_id', label: 'Employee', type: 'select', options: opts(lookups?.employees) },
        { key: 'department_id', label: 'Department', type: 'select', options: opts(lookups?.departments) },
        { key: 'job_position_id', label: 'Job Position', type: 'select', options: (filterValues) => opts(lookups?.jobPositions.filter((jobPosition) => !filterValues.department_id || String(jobPosition.department_id) === filterValues.department_id)) },
        { key: 'job_role_id', label: 'Job Role', type: 'select', options: (filterValues) => opts(lookups?.jobRoles.filter((jobRole) => !filterValues.job_position_id || String(jobRole.job_position_id) === filterValues.job_position_id)) },
        { key: 'shift_id', label: 'Shift', type: 'select', options: opts(lookups?.shifts) },
        { key: 'work_type_id', label: 'Work Type', type: 'select', options: opts(lookups?.workTypes) },
        { key: 'reporting_manager_id', label: 'Reporting Manager', type: 'select', options: (filterValues) => opts(inDepartment(lookups?.managers, filterValues.department_id)) },
        { key: 'company_id', label: 'Company', type: 'select', options: opts(lookups?.companies) },
        { key: 'is_active', label: 'Active?', type: 'segmented', options: [{ value: '', label: 'Any' }, { value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }] },
        { key: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female', 'Other'].map((group) => ({ value: group, label: group })) },
      ],
    },
    {
      title: 'Shift Request', fields: [
        { key: 'requested_shift_id', label: 'Requested Shift', type: 'select', options: opts(lookups?.shifts) },
        { key: 'previous_shift_id', label: 'Previous Shift', type: 'select', options: opts(lookups?.shifts) },
        { key: 'status', label: 'Status', type: 'select', options: STATUS_ORDER.map((shiftRequestStatus) => ({ value: shiftRequestStatus, label: STATUS_STYLE[shiftRequestStatus].label })) },
      ],
    },
    { title: 'Advanced', fields: [{ key: 'date_from', toKey: 'date_to', label: 'Requested Date', type: 'dateRange' }] },
    {
      title: 'Group By', fields: [{
        key: 'group_by', label: 'Group By', type: 'select',
        options: Object.entries(GROUP_BY).map(([value, currentValue]) => ({ value, label: currentValue.label })),
      }],
    },
  ];
}

/** Group By (applied in the browser, like Horilla's list grouping). */
export const GROUP_BY: Record<string, { label: string; of: (shiftRequest: ShiftRequest) => string }> = {
  employee: { label: 'Employee', of: (shiftRequest) => shiftRequest.employee.name },
  requested_shift: { label: 'Requested Shift', of: (shiftRequest) => shiftRequest.shift_name },
  previous_shift: { label: 'Current Shift', of: (shiftRequest) => shiftRequest.previous_shift_name ?? 'None' },
  requested_date: { label: 'Requested Date', of: (shiftRequest) => shiftRequest.requested_date },
};
