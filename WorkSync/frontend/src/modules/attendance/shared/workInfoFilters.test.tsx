import { describe, expect, it } from 'vitest';
import type { ScopedLookups } from '@/modules/employee';
import { workInfoSections } from './workInfoFilters';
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
  it('is empty, not crashing, before the lookups arrive', () => {
    expect(optionsOf(workInfoSections(undefined), 'employee_id')).toEqual([]);
  });
  it('Attendances adds the day, validation and overtime filters; Requests add type and status', () => {
    const attendance = attendanceFilterSections(lookups);
    for (const key of ['name_or_badge', 'employee_id', 'department_id', 'date_from', 'is_validated', 'flag', 'ot_status']) expect(field(attendance, key)).toBeDefined();
    const requests = requestFilterSections(lookups);
    for (const key of ['name_or_badge', 'employee_id', 'kind', 'status', 'date_from']) expect(field(requests, key)).toBeDefined();
    expect(optionsOf(requests, 'kind').map((option) => option.value)).toEqual(['attendance', 'overtime']);
  });
});
