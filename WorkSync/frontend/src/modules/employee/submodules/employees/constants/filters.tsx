import { Briefcase, User } from 'lucide-react';
import type { FilterSection } from '@/components/common/FilterDrawer';
import type { Option } from '@/types/common.types';
import type { ScopedLookups } from '../types/employee.types';
import { inDepartment } from '@/utils/people';

const opts = (list?: { id: number; name: string }[]): Option[] => (list ?? []).map((option) => ({ value: String(option.id), label: option.name }));

/** Filter drawer config for Employees ('search' is the Name or Badge ID text). */
export function employeeFilterSections(employeeLookups: ScopedLookups | undefined): FilterSection[] {
  return [
    { fields: [{ key: 'search', label: 'Name or Badge ID', type: 'text', placeholder: 'e.g. John, EMP0001, EMP0002' }] },
    {
      title: 'Work Info',
      icon: <Briefcase className="size-4" />,
      defaultOpen: true,
      fields: [
        { key: 'email', label: 'Email', type: 'text' },
        { key: 'company_id', label: 'Company', type: 'select', options: opts(employeeLookups?.companies) },
        { key: 'reporting_manager_id', label: 'Reporting Manager', type: 'select', placeholder: 'Search employee...', options: (filterValues) => opts(inDepartment(employeeLookups?.managers, filterValues.department_id)) },
        { key: 'department_id', label: 'Department', type: 'select', options: opts(employeeLookups?.departments) },
        { key: 'job_position_id', label: 'Job Position', type: 'select',
          options: (filterValues) => opts(employeeLookups?.jobPositions.filter((jobPosition) => !filterValues.department_id || String(jobPosition.department_id) === filterValues.department_id)) },
        { key: 'job_role_id', label: 'Job Role', type: 'select',
          options: (filterValues) => opts(employeeLookups?.jobRoles.filter((jobRole) => !filterValues.job_position_id || String(jobRole.job_position_id) === filterValues.job_position_id)) },
        { key: 'shift_id', label: 'Shift', type: 'select', options: opts(employeeLookups?.shifts) },
        { key: 'work_type_id', label: 'Work Type', type: 'select', options: opts(employeeLookups?.workTypes) },
        { key: 'tag_id', label: 'Employee Tag', type: 'select', options: opts(employeeLookups?.tags) },
        { key: 'is_active', label: 'Active?', type: 'segmented', options: [{ value: '', label: 'Any' }, { value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }] },
      ],
    },
    {
      title: 'Employment & Personal',
      icon: <User className="size-4" />,
      fields: [
        { key: 'employee_type_id', label: 'Employee Type', type: 'select', options: opts(employeeLookups?.employeeTypes) },
        { key: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female', 'Other'].map((group) => ({ value: group, label: group })) },
        { key: 'joined_from', toKey: 'joined_to', label: 'Date of Joining', type: 'dateRange' },
      ],
    },
  ];
}
