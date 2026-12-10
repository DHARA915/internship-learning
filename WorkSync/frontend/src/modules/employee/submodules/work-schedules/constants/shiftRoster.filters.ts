import type { FilterSection } from '@/components/common/FilterDrawer';
import type { ScopedLookups } from '@/modules/employee';
import { inDepartment } from '@/utils/people';

const opts = (list?: { id: number; name: string }[]) => (list ?? []).map((item) => ({ value: String(item.id), label: item.name }));

/** Horilla "Filter Roster Planner": Name or Badge ID, Work Info and the Date Range. */
export function shiftRosterFilterSections(lookups: ScopedLookups | undefined): FilterSection[] {
  return [
    { fields: [{ key: 'name_or_badge', label: 'Name or Badge ID', type: 'text', placeholder: 'Name or Badge ID' }] },
    {
      title: 'Work Info', defaultOpen: true, fields: [
        { key: 'employee_id', label: 'Employee', type: 'select', options: opts(lookups?.employees) },
        { key: 'department_id', label: 'Department', type: 'select', options: opts(lookups?.departments) },
        { key: 'job_position_id', label: 'Job Position', type: 'select', options: (filterValues) => opts(lookups?.jobPositions.filter((jobPosition) => !filterValues.department_id || String(jobPosition.department_id) === filterValues.department_id)) },
        { key: 'job_role_id', label: 'Job Role', type: 'select', options: (filterValues) => opts(lookups?.jobRoles.filter((jobRole) => !filterValues.job_position_id || String(jobRole.job_position_id) === filterValues.job_position_id)) },
        { key: 'shift_id', label: 'Shift', type: 'select', options: opts(lookups?.shifts) },
        { key: 'work_type_id', label: 'Work Type', type: 'select', options: opts(lookups?.workTypes) },
        { key: 'reporting_manager_id', label: 'Reporting Manager', type: 'select', options: (filterValues) => opts(inDepartment(lookups?.managers, filterValues.department_id)) },
        { key: 'company_id', label: 'Company', type: 'select', options: opts(lookups?.companies) },
      ],
    },
    { title: 'Date Range', defaultOpen: true, fields: [{ key: 'date_from', toKey: 'date_to', label: 'Date Range', type: 'dateRange' }] },
  ];
}

const iso = (date: Date) => date.toLocaleDateString('en-CA');
export const addDays = (date: string, count: number) => { const currentDate = new Date(`${date}T00:00:00`); currentDate.setDate(currentDate.getDate() + count); return iso(currentDate); };
export const today = () => iso(new Date());
/** Monday to Sunday of the week `date` is in. */
export function weekOf(date: string): [string, string] {
  const currentDate = new Date(`${date}T00:00:00`);
  const monday = addDays(date, -((currentDate.getDay() + 6) % 7));
  return [monday, addDays(monday, 6)];
}
export const daysIn = (from: string, until: string) => Math.round((new Date(`${until}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime()) / 86_400_000) + 1;
