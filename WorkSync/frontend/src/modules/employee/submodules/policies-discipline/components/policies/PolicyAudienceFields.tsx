import { useMemo } from 'react';
import { Lock } from 'lucide-react';
import { FormField } from '@/components/common/form-field';
import { EmployeesField } from '@/components/common/EmployeesField';
import { PERMISSIONS } from '@/hooks/auth/usePermission';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import type { AudienceIds } from '../../types/policy.types';
import { AudiencePreview } from './AudiencePreview';

export interface AudienceValue extends AudienceIds { is_visible_to_all: boolean }

interface Props {
  value: AudienceValue;
  onChange: (value: AudienceValue) => void;
  errors: Partial<Record<keyof AudienceValue, string>>;
  /** HR Executive on a published policy: shown but not changeable. */
  locked?: boolean;
}

const toStrings = (ids: number[]) => ids.map(String);
const toIds = (values: string[]) => values.map(Number);

/**
 * "Publish to all" switch; when off, Employees, Department and Job Position pickers. Picks combine with OR
 * (anyone matching at least one), so the pickers never filter each other.
 */
export function PolicyAudienceFields({ value, onChange, errors, locked }: Props) {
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
  const set = (patch: Partial<AudienceValue>) => onChange({ ...value, ...patch });

  return (
    <div className="space-y-3">
      <FormField type="switch" name="is_visible_to_all" label="Publish to all" disabled={locked}
        help="On: every employee sees this policy. Off: only the employees, departments and job positions you choose."
        value={value.is_visible_to_all} onChange={(currentValue) => set({ is_visible_to_all: currentValue })} />

      {locked && (
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Lock className="size-3.5" /> Only HR Manager can change who sees a published policy.
        </p>
      )}

      {!value.is_visible_to_all && (
        <fieldset disabled={locked} className="space-y-3 rounded-md border border-border p-3">
          <legend className="px-1 text-xs text-muted-foreground">Visible to anyone who matches at least one selection</legend>
          <EmployeesField id="policy-employees" employees={employees} value={toStrings(value.employee_ids)} error={errors.employee_ids} onChange={(values) => set({ employee_ids: toIds(values) })} />
          <FormField type="multiselect" name="department_ids" label="Department" placeholder="Choose departments" helperText="Everyone currently in these departments"
            options={options.departments} value={toStrings(value.department_ids)} onChange={(values) => set({ department_ids: toIds(values) })} error={errors.department_ids} />
          <FormField type="multiselect" name="job_position_ids" label="Job Position" placeholder="Choose job positions" helperText="Everyone currently in these job positions"
            options={options.jobPositions} value={toStrings(value.job_position_ids)} onChange={(values) => set({ job_position_ids: toIds(values) })} error={errors.job_position_ids} />
          <AudiencePreview audience={value} />
        </fieldset>
      )}
    </div>
  );
}
