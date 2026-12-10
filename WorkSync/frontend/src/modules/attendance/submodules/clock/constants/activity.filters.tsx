import { Briefcase, CalendarDays } from 'lucide-react';
import type { FilterSection } from '@/components/common/FilterDrawer';
import type { Option } from '@/types/common.types';
import type { ScopedLookups } from '@/modules/employee';
import { inDepartment } from '@/utils/people';

const opts = (list?: { id: number; name: string }[]): Option[] => (list ?? []).map((option) => ({ value: String(option.id), label: option.name }));

/** "Filter Check-in / Check-out Log" drawer (Horilla): Name or Badge ID, Work Info, Attendance dates. */
export function activityFilterSections(employeeLookups: ScopedLookups | undefined): FilterSection[] {
  return [
    { fields: [{ key: 'name_or_badge', label: 'Name or Badge ID', type: 'text', placeholder: 'e.g. John, EMP0001, EMP0002' }] },
    {
      title: 'Work Info', icon: <Briefcase className="size-4" />, defaultOpen: true,
      fields: [
        { key: 'employee_id', label: 'Employee', type: 'select', placeholder: 'Search employee...', options: opts(employeeLookups?.employees) },
        { key: 'department_id', label: 'Department', type: 'select', options: opts(employeeLookups?.departments) },
        { key: 'shift_id', label: 'Shift', type: 'select', options: opts(employeeLookups?.shifts) },
        { key: 'reporting_manager_id', label: 'Reporting Manager', type: 'select', options: (filterValues) => opts(inDepartment(employeeLookups?.managers, filterValues.department_id)) },
        { key: 'company_id', label: 'Company', type: 'select', options: opts(employeeLookups?.companies) },
        { key: 'job_position_id', label: 'Job Position', type: 'select',
          options: (filterValues) => opts(employeeLookups?.jobPositions.filter((jobPosition) => !filterValues.department_id || String(jobPosition.department_id) === filterValues.department_id)) },
        { key: 'work_type_id', label: 'Work Type', type: 'select', options: opts(employeeLookups?.workTypes) },
      ],
    },
    {
      title: 'Check-in / Check-out Log', icon: <CalendarDays className="size-4" />, defaultOpen: true,
      fields: [{ key: 'date_from', label: 'Attendance Date', type: 'dateRange', toKey: 'date_to' }],
    },
  ];
}
