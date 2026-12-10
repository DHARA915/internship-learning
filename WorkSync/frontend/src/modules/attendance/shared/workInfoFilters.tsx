import { Briefcase } from 'lucide-react';
import type { FilterSection, FilterValues } from '@/components/common/FilterDrawer';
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
 * The filter options that fit the viewer: on a team list the viewer's own days are never in the list, so they are not offered in Employee,
 * and only the departments of the people the viewer's scope reaches are offered (a department nobody in scope belongs to could only give an empty list).
 */
export function lookupsForView(lookups: ScopedLookups | undefined, team: boolean, viewerId: number | null): ScopedLookups | undefined {
  if (!lookups) return lookups;
  const employees = team && viewerId !== null ? lookups.employees.filter((person) => person.id !== viewerId) : lookups.employees;
  const departmentIds = new Set(lookups.employees.map((person) => person.department_id));
  const departments = lookups.employees.length ? lookups.departments.filter((department) => departmentIds.has(department.id)) : lookups.departments;
  return { ...lookups, employees, departments };
}

/**
 * An employee who reaches only themselves (their own lists) has nobody else to filter by: Employee and Department are filled in with
 * their own, and nothing else can be chosen. Nothing is locked on a list of several people.
 */
export function lockedFilterValues(lookups: ScopedLookups | undefined, team: boolean, viewerId: number | null): FilterValues {
  const only = lookups?.employees.length === 1 ? lookups.employees[0] : undefined;
  if (!only || team || only.id !== viewerId) return {};
  return { employee_id: String(only.id), ...(only.department_id !== null && { department_id: String(only.department_id) }) };
}
export const withLocked = (values: FilterValues, locked: FilterValues): FilterValues => ({ ...values, ...locked });
/** The locked values are always there, so they are not saved as filters the person chose. */
export const withoutLocked = (values: FilterValues, locked: FilterValues): FilterValues => Object.fromEntries(Object.entries(values).filter(([key]) => !(key in locked)));
