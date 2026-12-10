/**
 * Narrows a list of people (reporting managers, employees) to one department when a department is chosen in a filter; with none chosen the
 * whole list stays. Used so the Reporting Manager dropdown only offers the managers of the selected department.
 */
export function inDepartment<Person extends { department_id: number | null }>(people: Person[] | undefined, departmentId: string | undefined): Person[] | undefined {
  return departmentId ? people?.filter((person) => String(person.department_id) === departmentId) : people;
}
