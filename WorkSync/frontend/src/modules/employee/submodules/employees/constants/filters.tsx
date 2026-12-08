import { Briefcase, User } from 'lucide-react';
import type { FilterSection } from '@/components/common/FilterDrawer';
import type { Option } from '@/types/common.types';
import type { EmployeeLookups } from '../types/employee.types';

const opts = (list?: { id: number; name: string }[]): Option[] => (list ?? []).map((option) => ({ value: String(option.id), label: option.name }));

/** Filter drawer config for Employees ('search' is the Name or Badge ID text). */
export function employeeFilterSections(l: EmployeeLookups | undefined): FilterSection[] {
  return [
    { fields: [{ key: 'search', label: 'Name or Badge ID', type: 'text', placeholder: 'e.g. John, EMP0001, EMP0002' }] },
    {
      title: 'Work Info',
      icon: <Briefcase className="size-4" />,
      defaultOpen: true,
      fields: [
        { key: 'email', label: 'Email', type: 'text' },
        { key: 'company_id', label: 'Company', type: 'select', options: opts(l?.companies) },
        { key: 'reporting_manager_id', label: 'Reporting Manager', type: 'select', placeholder: 'Search employee...', options: opts(l?.managers) },
        { key: 'department_id', label: 'Department', type: 'select', options: opts(l?.departments) },
        { key: 'job_position_id', label: 'Job Position', type: 'select',
          options: (d) => opts(l?.jobPositions.filter((jobPosition) => !d.department_id || String(jobPosition.department_id) === d.department_id)) },
        { key: 'job_role_id', label: 'Job Role', type: 'select',
          options: (d) => opts(l?.jobRoles.filter((jobRole) => !d.job_position_id || String(jobRole.job_position_id) === d.job_position_id)) },
        { key: 'shift_id', label: 'Shift', type: 'select', options: opts(l?.shifts) },
        { key: 'work_type_id', label: 'Work Type', type: 'select', options: opts(l?.workTypes) },
        { key: 'tag_id', label: 'Employee Tag', type: 'select', options: opts(l?.tags) },
        { key: 'is_active', label: 'Active?', type: 'segmented', options: [{ value: '', label: 'Any' }, { value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }] },
      ],
    },
    {
      title: 'Employment & Personal',
      icon: <User className="size-4" />,
      fields: [
        { key: 'employee_type_id', label: 'Employee Type', type: 'select', options: opts(l?.employeeTypes) },
        { key: 'gender', label: 'Gender', type: 'select', options: ['Male', 'Female', 'Other'].map((group) => ({ value: group, label: group })) },
        { key: 'joined_from', toKey: 'joined_to', label: 'Date of Joining', type: 'dateRange' },
      ],
    },
  ];
}
