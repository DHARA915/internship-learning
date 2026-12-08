import { Briefcase, FileText, SlidersHorizontal } from 'lucide-react';
import type { FilterSection } from '@/components/common/FilterDrawer';
import type { Option } from '@/types/common.types';
import type { EmployeeLookups } from '@/modules/employee';
import { CONTRACT_STATUS_OPTIONS, FILING_STATUS_OPTIONS, PAY_FREQUENCY_OPTIONS, WAGE_TYPE_OPTIONS } from './contract.options';

const opts = (list?: { id: number; name: string }[]): Option[] => (list ?? []).map((option) => ({ value: String(option.id), label: option.name }));

/** "Filter Contracts" drawer (Horilla): Name or Badge ID, Contract, Work Info, Advanced. */
export function contractFilterSections(employeeLookups: EmployeeLookups | undefined): FilterSection[] {
  return [
    { fields: [{ key: 'search', label: 'Name or Badge ID', type: 'text', placeholder: 'e.g. John, EMP0001, EMP0002' }] },
    {
      title: 'Contract', icon: <FileText className="size-4" />, defaultOpen: true,
      fields: [
        { key: 'employee_id', label: 'Employee', type: 'select', placeholder: 'Search employee...', options: opts(employeeLookups?.managers) },
        { key: 'wage_type', label: 'Wage Type', type: 'select', half: true, placeholder: '---------', options: [...WAGE_TYPE_OPTIONS] },
        { key: 'filing_status', label: 'Filing Status', type: 'select', half: true, placeholder: '---------', options: FILING_STATUS_OPTIONS },
        { key: 'pay_frequency', label: 'Pay Frequency', type: 'select', half: true, placeholder: '---------', options: [...PAY_FREQUENCY_OPTIONS] },
        { key: 'contract_status', label: 'Status', type: 'multiselect', half: true, placeholder: 'Select...', options: [...CONTRACT_STATUS_OPTIONS] },
      ],
    },
    {
      title: 'Work Info', icon: <Briefcase className="size-4" />, defaultOpen: true,
      fields: [
        { key: 'company_id', label: 'Company', type: 'select', options: opts(employeeLookups?.companies) },
        { key: 'department_id', label: 'Department', type: 'select', options: opts(employeeLookups?.departments) },
        { key: 'job_position_id', label: 'Job Position', type: 'select',
          options: (filterValues) => opts(employeeLookups?.jobPositions.filter((jobPosition) => !filterValues.department_id || String(jobPosition.department_id) === filterValues.department_id)) },
        { key: 'job_role_id', label: 'Job Role', type: 'select',
          options: (filterValues) => opts(employeeLookups?.jobRoles.filter((jobRole) => !filterValues.job_position_id || String(jobRole.job_position_id) === filterValues.job_position_id)) },
        { key: 'shift_id', label: 'Shift', type: 'select', options: opts(employeeLookups?.shifts) },
        { key: 'work_type_id', label: 'Work Type', type: 'select', options: opts(employeeLookups?.workTypes) },
      ],
    },
    {
      title: 'Advanced', icon: <SlidersHorizontal className="size-4" />,
      fields: [
        { key: 'start_from', label: 'Contract Start Date', type: 'dateRange', toKey: 'start_to' },
        { key: 'end_from', label: 'Contract End Date', type: 'dateRange', toKey: 'end_to' },
        { key: 'wage_min', label: 'Contract Wage At Least', type: 'number', half: true, placeholder: '0' },
        { key: 'wage_max', label: 'Contract Wage At Most', type: 'number', half: true, placeholder: '0' },
      ],
    },
  ];
}
