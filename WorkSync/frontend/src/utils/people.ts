import type { ScopedLookups } from '@/modules/employee';

/**
 * Narrows a list of people (reporting managers, employees) to one department when a department is chosen in a filter; with none chosen the
 * whole list stays. Used so the Reporting Manager dropdown only offers the managers of the selected department.
 */
export function inDepartment<Person extends { department_id: number | null }>(people: Person[] | undefined, departmentId: string | undefined): Person[] | undefined {
  return departmentId ? people?.filter((person) => String(person.department_id) === departmentId) : people;
}

interface WorkInfoLists {
  departments: { id: number }[]; shifts: { id: number }[]; companies: { id: number }[]; workTypes: { id: number }[]; employeeTypes: { id: number }[];
  jobPositions: { id: number }[]; jobRoles: { id: number }[];
}
interface WorkInfoPerson {
  department_id: number | null; shift_id?: number | null; company_id?: number | null; work_type_id?: number | null; employee_type_id?: number | null;
  job_position_id?: number | null; job_role_id?: number | null;
}

/**
 * Narrows the filter lists to what the people in scope really have: an employee who reaches only themselves is offered their own department,
 * shift, company ... and nothing else; a manager only what their team has. With nobody in scope (still loading) the lists stay whole.
 */
export function narrowToPeople<Lists extends WorkInfoLists>(lists: Lists, people: WorkInfoPerson[]): Lists {
  if (!people.length) return lists;
  const keep = <Item extends { id: number }>(items: Item[], pick: (person: WorkInfoPerson) => number | null | undefined) => {
    const used = new Set(people.map(pick));
    return items.filter((item) => used.has(item.id));
  };
  return {
    ...lists,
    departments: keep(lists.departments, (person) => person.department_id), shifts: keep(lists.shifts, (person) => person.shift_id),
    companies: keep(lists.companies, (person) => person.company_id), workTypes: keep(lists.workTypes, (person) => person.work_type_id),
    employeeTypes: keep(lists.employeeTypes, (person) => person.employee_type_id), jobPositions: keep(lists.jobPositions, (person) => person.job_position_id),
    jobRoles: keep(lists.jobRoles, (person) => person.job_role_id),
  };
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
