import { describe, expect, it } from 'vitest';
import { inDepartment, narrowToPeople } from '@/utils/people';

const lists = {
  departments: [{ id: 1 }, { id: 2 }, { id: 3 }], shifts: [{ id: 10 }, { id: 11 }], companies: [{ id: 5 }, { id: 6 }], workTypes: [{ id: 20 }, { id: 21 }],
  employeeTypes: [{ id: 30 }, { id: 31 }], jobPositions: [{ id: 40 }, { id: 41 }], jobRoles: [{ id: 50 }, { id: 51 }],
};

describe('filter lists follow the people in scope', () => {
  it('one employee gets only their own department, shift, company, work type, position and role', () => {
    const narrowed = narrowToPeople(lists, [{ department_id: 2, shift_id: 11, company_id: 5, work_type_id: 21, employee_type_id: 30, job_position_id: 41, job_role_id: 50 }]);
    expect(narrowed).toEqual({ departments: [{ id: 2 }], shifts: [{ id: 11 }], companies: [{ id: 5 }], workTypes: [{ id: 21 }], employeeTypes: [{ id: 30 }], jobPositions: [{ id: 41 }], jobRoles: [{ id: 50 }] });
  });

  it('a team gets what any of them has', () => {
    const narrowed = narrowToPeople(lists, [{ department_id: 1, shift_id: 10 }, { department_id: 3, shift_id: 11 }]);
    expect(narrowed.departments).toEqual([{ id: 1 }, { id: 3 }]);
    expect(narrowed.shifts).toEqual([{ id: 10 }, { id: 11 }]);
  });

  it('with nobody in scope yet (still loading) the lists stay whole', () => {
    expect(narrowToPeople(lists, [])).toBe(lists);
  });

  it('keeps only the people of a chosen department', () => {
    const people = [{ id: 1, department_id: 1 }, { id: 2, department_id: 2 }];
    expect(inDepartment(people, '2')).toEqual([{ id: 2, department_id: 2 }]);
    expect(inDepartment(people, undefined)).toBe(people);
  });
});
