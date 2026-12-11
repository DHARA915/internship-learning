import { useMemo } from 'react';
import { Controller, useWatch, type UseFormReturn } from 'react-hook-form';
import { Lock } from 'lucide-react';
import { FormField } from '@/components/common/form-field';
import { EmployeesField } from '@/components/common/EmployeesField';
import { PERMISSIONS } from '@/hooks/auth/usePermission';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import type { PolicyValues } from '../../schemas/policy.schema';
import { AudiencePreview } from './AudiencePreview';

interface Props {
  form: UseFormReturn<PolicyValues>;
  /** HR Executive on a published policy: shown but not changeable. */
  locked?: boolean;
}

const toStrings = (ids: number[]) => ids.map(String);
const toIds = (values: string[]) => values.map(Number);

/**
 * "Publish to all" switch; when off, Employees, Department and Job Position pickers. Picks combine with OR
 * (anyone matching at least one), so the pickers never filter each other.
 */
export function PolicyAudienceFields({ form, locked }: Props) {
  const { control, clearErrors } = form;
  const [isVisibleToAll, employeeIds, departmentIds, jobPositionIds] = useWatch({ control, name: ['is_visible_to_all', 'employee_ids', 'department_ids', 'job_position_ids'] });
  const { data: lookups } = useEmployeeLookups();
  const employees = usePickerEmployees(PERMISSIONS.policy.create);
  const options = useMemo(() => {
    const departments = new Map((lookups?.departments ?? []).map((data) => [data.id, data.name]));
    return {
      departments: (lookups?.departments ?? []).map((data) => ({ value: String(data.id), label: data.name })),
      // Names repeat across departments ("Manager"), so the department is part of the label.
      jobPositions: (lookups?.jobPositions ?? []).map((item) => ({
        value: String(item.id), label: item.department_id && departments.has(item.department_id) ? `${item.name} (${departments.get(item.department_id)})` : item.name,
      })),
    };
  }, [lookups]);
  // The one message about the audience sits under Employees: any change to who is chosen clears it.
  const changed = () => clearErrors('employee_ids');

  return (
    <div className="space-y-3">
      <Controller control={control} name="is_visible_to_all" render={({ field }) => (
        <FormField type="switch" name="is_visible_to_all" label="Publish to all" disabled={locked}
          help="On: every employee sees this policy. Off: only the employees, departments and job positions you choose."
          value={field.value} onChange={(value) => { changed(); field.onChange(value); }} />
      )} />

      {locked && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5" /> Only HR Manager can change who sees a published policy.
        </p>
      )}

      {!isVisibleToAll && (
        <fieldset disabled={locked} className="space-y-3 rounded-md border border-border p-3">
          <legend className="px-1 text-xs text-muted-foreground">Visible to anyone who matches at least one selection</legend>
          <Controller control={control} name="employee_ids" render={({ field, fieldState }) => (
            <EmployeesField id="policy-employees" employees={employees} value={toStrings(field.value)} error={fieldState.error?.message} onChange={(values) => { changed(); field.onChange(toIds(values)); }} />
          )} />
          <Controller control={control} name="department_ids" render={({ field, fieldState }) => (
            <FormField type="multiselect" name="department_ids" label="Department" placeholder="Choose departments" helperText="Everyone currently in these departments"
              options={options.departments} value={toStrings(field.value)} onChange={(values) => { changed(); field.onChange(toIds(values)); }} error={fieldState.error?.message} />
          )} />
          <Controller control={control} name="job_position_ids" render={({ field, fieldState }) => (
            <FormField type="multiselect" name="job_position_ids" label="Job Position" placeholder="Choose job positions" helperText="Everyone currently in these job positions"
              options={options.jobPositions} value={toStrings(field.value)} onChange={(values) => { changed(); field.onChange(toIds(values)); }} error={fieldState.error?.message} />
          )} />
          <AudiencePreview audience={{ employee_ids: employeeIds, department_ids: departmentIds, job_position_ids: jobPositionIds }} />
        </fieldset>
      )}
    </div>
  );
}
