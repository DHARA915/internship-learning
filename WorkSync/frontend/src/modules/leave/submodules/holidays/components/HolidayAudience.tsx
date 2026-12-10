import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { employeeLabel } from '@/components/common/EmployeesField';
import { useHoliday } from '@/hooks/queries/leave/useLeaveConfiguration';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';
import type { Holiday } from '../../../shared/leave.types';

const namesOf = (ids: number[], list: { id: number; name: string }[] | undefined) => ids.map((id) => list?.find((item) => item.id === id)?.name ?? `#${id}`).join(', ');

/** In a holiday's details: its description, and who it is for when not everyone (departments, job positions, employees by name). */
export function HolidayAudience({ holiday }: { holiday: Holiday }) {
  const detail = useHoliday(holiday.is_for_all ? null : holiday.id);
  const { data: lookups } = useEmployeeLookups();
  const people = usePickerEmployees(holiday.is_for_all ? undefined : P.holiday.view);
  const audience = detail.data?.id === holiday.id ? detail.data : null;
  const groups = audience ? [
    { label: 'Departments', ids: audience.department_ids, list: lookups?.departments },
    { label: 'Job Positions', ids: audience.job_position_ids, list: lookups?.jobPositions },
    { label: 'Employees', ids: audience.employee_ids, list: people.map((person) => ({ id: person.id, name: employeeLabel(person) })) },
  ].filter((group) => group.ids.length > 0) : [];
  return (
    <>
      {holiday.description && <section aria-label="Description"><h3 className="mb-1 text-sm font-semibold">Description</h3><p className="text-sm text-text-soft">{holiday.description}</p></section>}
      {groups.length > 0 && (
        <section aria-label="Available for">
          <h3 className="mb-1 text-sm font-semibold">Available for</h3>
          <dl className="space-y-1 text-sm">{groups.map((group) => <div key={group.label}><dt className="inline text-text-soft">{group.label}: </dt><dd className="inline font-medium">{namesOf(group.ids, group.list)}</dd></div>)}</dl>
        </section>
      )}
    </>
  );
}
