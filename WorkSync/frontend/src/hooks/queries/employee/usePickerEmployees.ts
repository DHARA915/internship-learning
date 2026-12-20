import { useMemo } from 'react';
import type { PickerEmployee } from '@/components/common/EmployeesField';
import type { ScopedEmployee } from '@/modules/employee';
import { useScopedLookups } from './useEmployees';

/** What a picker needs from each employee, whatever list they came from (scoped or company-wide). */
export function toPickerEmployees(employees: ScopedEmployee[]): PickerEmployee[] {
  return employees.map((employee) => ({
    id: employee.id, name: employee.full_name ?? employee.name, badge_id: employee.badge_id ?? null, photo_url: employee.photo_url ?? null, date_joining: employee.date_joining ?? null,
    department_id: employee.department_id, job_position_id: employee.job_position_id, company_id: employee.company_id, work_type_id: employee.work_type_id,
    shift_id: employee.shift_id, employee_type_id: employee.employee_type_id, job_role_id: employee.job_role_id,
  }));
}

/**
 * The employees a form may offer in its employee picker (`EmployeesField`): everyone the viewer's scope for `permission` reaches, with the work info
 * and joining date the picker filters on. Pass the permission the form needs (for example the create key of the page); no permission (a closed dialog) asks for nothing.
 */
export function usePickerEmployees(permission: string | undefined): PickerEmployee[] {
  const { data } = useScopedLookups(permission);
  return useMemo(() => toPickerEmployees(data?.employees ?? []), [data]);
}

/** Someone a form's own options list offers (it already limited who may be chosen). */
interface OfferedEmployee { id: number; name: string; badge_id?: string | null; photo_url?: string | null }

/**
 * A form whose server already decides who may be chosen keeps that list, and the picker's filters get the work info from the viewer's scope
 * (`usePickerEmployees`). People the scope list does not know are still offered, only without the work info to filter by.
 */
export function withWorkInfo(offered: OfferedEmployee[], scoped: PickerEmployee[]): PickerEmployee[] {
  const byId = new Map(scoped.map((employee) => [employee.id, employee]));
  return offered.map((person) => ({ ...(byId.get(person.id) ?? {}), id: person.id, name: person.name, badge_id: person.badge_id ?? byId.get(person.id)?.badge_id ?? null, photo_url: person.photo_url ?? byId.get(person.id)?.photo_url ?? null }));
}
