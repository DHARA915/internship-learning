import { describe, expect, it } from 'vitest';
import type { ScopedLookups } from '@/modules/employee';
import { lockedFilterValues, lookupsForView, withLocked, withoutLocked, workInfoSections } from './workInfoFilters';
import { attendanceFilterSections } from '../submodules/attendances/constants/attendance.filters';
import { requestFilterSections } from '../submodules/requests/constants/request.filters';

const person = (id: number, name: string) => ({ id, name, department_id: null });
const lookups = {
  employees: [person(1, 'Daniel'), person(2, 'Hannah')], managers: [person(1, 'Daniel')],
  companies: [], departments: [{ id: 4, name: 'Sales' }], jobPositions: [], jobRoles: [], shifts: [{ id: 1, name: 'Regular' }], workTypes: [], employeeTypes: [], tags: [],
} as ScopedLookups;
const field = (sections: ReturnType<typeof workInfoSections>, key: string) => sections.flatMap((section) => section.fields).find((candidate) => candidate.key === key)!;
const optionsOf = (sections: ReturnType<typeof workInfoSections>, key: string) => {
  const found = field(sections, key) as { options: unknown };
  return (typeof found.options === 'function' ? found.options({}) : found.options) as { value: string; label: string }[];
};

describe('Attendance filter drawers', () => {
  it('Employee lists the scoped employees and Reporting Manager only the scoped managers (not everyone)', () => {
    const sections = workInfoSections(lookups);
    expect(optionsOf(sections, 'employee_id').map((option) => option.label)).toEqual(['Daniel', 'Hannah']);
    expect(optionsOf(sections, 'reporting_manager_id').map((option) => option.label)).toEqual(['Daniel']);
  });
  it('Reporting Manager (and Employee) follow the chosen Department: only that department’s people are offered', () => {
    const inSales = { ...lookups, departments: [{ id: 4, name: 'Sales' }, { id: 5, name: 'Engineering' }],
      managers: [{ id: 1, name: 'Daniel', department_id: 5 }, { id: 7, name: 'Olivia', department_id: 4 }], employees: [{ id: 1, name: 'Daniel', department_id: 5 }, { id: 8, name: 'Ava', department_id: 4 }] } as ScopedLookups;
    const sections = workInfoSections(inSales);
    const optionsFor = (key: string, values: Record<string, string>) => ((field(sections, key) as { options: (filterValues: Record<string, string>) => { label: string }[] }).options(values)).map((option) => option.label);
    expect(optionsFor('reporting_manager_id', {})).toEqual(['Daniel', 'Olivia']);
    expect(optionsFor('reporting_manager_id', { department_id: '4' })).toEqual(['Olivia']);
    expect(optionsFor('reporting_manager_id', { department_id: '5' })).toEqual(['Daniel']);
    expect(optionsFor('employee_id', { department_id: '4' })).toEqual(['Ava']);
  });
  it('is empty, not crashing, before the lookups arrive', () => {
    expect(optionsOf(workInfoSections(undefined), 'employee_id')).toEqual([]);
  });
  it('Attendances adds the day, validation and overtime filters; Requests add status and day', () => {
    const attendance = attendanceFilterSections(lookups);
    for (const key of ['name_or_badge', 'employee_id', 'department_id', 'date_from', 'is_validated', 'flag', 'ot_status']) expect(field(attendance, key)).toBeDefined();
    const requests = requestFilterSections(lookups);
    for (const key of ['name_or_badge', 'employee_id', 'status', 'date_from']) expect(field(requests, key)).toBeDefined();
    // Only the Attendance Requests tab has two types (time change / confirm day) to tell apart; Overtime has one.
    expect(optionsOf(requests, 'kind').map((option) => option.value)).toEqual(['attendance', 'confirmation']);
    expect(field(requestFilterSections(lookups, 'overtime'), 'kind')).toBeUndefined();
  });

  it('on a team list the viewer is not offered as an Employee (their own days are never in it)', () => {
    expect(lookupsForView(lookups, true, 1)!.employees.map((employee) => employee.name)).toEqual(['Hannah']);
    expect(lookupsForView(lookups, false, 1)!.employees.map((employee) => employee.name)).toEqual(['Daniel', 'Hannah']); // my own list: unchanged
    expect(lookupsForView(lookups, true, null)!.employees).toHaveLength(2); // Super Admin has no employee record
    expect(lookupsForView(undefined, true, 1)).toBeUndefined();
  });
});

describe('filters for someone who reaches only themselves', () => {
  const mine = { ...lookups, employees: [{ id: 9, name: 'Hannah Kim', department_id: 4 }], managers: [], departments: [{ id: 4, name: 'Sales' }, { id: 5, name: 'Engineering' }] } as ScopedLookups;

  it('only their own department is offered (not every department of the company)', () => {
    expect(lookupsForView(mine, false, 9)!.departments.map((department) => department.name)).toEqual(['Sales']);
  });

  it('Employee and Department are filled in with their own and cannot be anything else', () => {
    expect(lockedFilterValues(mine, false, 9)).toEqual({ employee_id: '9', department_id: '4' });
    const locked = lockedFilterValues(mine, false, 9);
    // they are shown in the drawer but never saved as a filter
    expect(withLocked({ flag: 'late' }, locked)).toEqual({ flag: 'late', employee_id: '9', department_id: '4' });
    expect(withoutLocked({ flag: 'late', employee_id: '9', department_id: '4' }, locked)).toEqual({ flag: 'late' });
  });

  it('nothing is locked on a list of several people, on a team list, or for someone else’s only person', () => {
    expect(lockedFilterValues(lookups, false, 1)).toEqual({});
    expect(lockedFilterValues(mine, true, 9)).toEqual({});
    expect(lockedFilterValues(mine, false, 3)).toEqual({});
    expect(lockedFilterValues(undefined, false, 9)).toEqual({});
  });
});
