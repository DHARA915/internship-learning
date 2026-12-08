import type { FilterSection } from '@/components/common/FilterDrawer';
import type { EmployeeLookups } from '@/modules/employee';
import type { WorkTypeRequest } from '../types/workTypeRequest.types';
import { WORK_TYPE_STATUS_ORDER, WORK_TYPE_STATUS_STYLE } from './workTypeRequest.status';
import { shiftRequestFilterSections } from './shiftRequest.filters';

const opts = (list?: { id: number; name: string }[]) => (list ?? []).map((item) => ({ value: String(item.id), label: item.name }));

/** Horilla work type request filter: Name or Badge ID and Work Info (as for shift requests), Work Type Request, Advanced and Group By. */
export function workTypeRequestFilterSections(lookups: EmployeeLookups | undefined): FilterSection[] {
  const [nameOrBadge, workInfo, , advanced] = shiftRequestFilterSections(lookups);
  return [
    nameOrBadge!, workInfo!,
    {
      title: 'Work Type Request', fields: [
        { key: 'requested_work_type_id', label: 'Requested Work Type', type: 'select', options: opts(lookups?.workTypes) },
        { key: 'previous_work_type_id', label: 'Previous Work Type', type: 'select', options: opts(lookups?.workTypes) },
        { key: 'status', label: 'Status', type: 'select', options: WORK_TYPE_STATUS_ORDER.map((workTypeRequestStatus) => ({ value: workTypeRequestStatus, label: WORK_TYPE_STATUS_STYLE[workTypeRequestStatus].label })) },
      ],
    },
    advanced!,
    {
      title: 'Group By', fields: [{
        key: 'group_by', label: 'Group By', type: 'select',
        options: Object.entries(WORK_TYPE_GROUP_BY).map(([value, currentValue]) => ({ value, label: currentValue.label })),
      }],
    },
  ];
}

/** Group By (applied in the browser, like Horilla's list grouping). */
export const WORK_TYPE_GROUP_BY: Record<string, { label: string; of: (workTypeRequest: WorkTypeRequest) => string }> = {
  employee: { label: 'Employee', of: (workTypeRequest) => workTypeRequest.employee.name },
  requested_work_type: { label: 'Requested Work Type', of: (workTypeRequest) => workTypeRequest.work_type_name },
  previous_work_type: { label: 'Current Work Type', of: (workTypeRequest) => workTypeRequest.previous_work_type_name ?? 'None' },
  requested_date: { label: 'Requested Date', of: (workTypeRequest) => workTypeRequest.requested_date },
};
