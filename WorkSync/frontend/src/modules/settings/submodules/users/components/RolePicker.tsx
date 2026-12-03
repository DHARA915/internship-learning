import { FormField } from '@/components/common/form-field';
import type { AssignableRole } from '../types/account.types';

interface Props {
  roles: AssignableRole[];
  value: number[];
  onChange: (ids: number[]) => void;
  disabled?: boolean;
}

/**
 * Checkbox list of hand-assigned roles. A role the viewer couldn't grant is shown but disabled,
 * with the reason, so nobody can hand out more access than they have.
 */
export function RolePicker({ roles, value, onChange, disabled }: Props) {
  const toggle = (id: number, on: boolean) => onChange(on ? [...value, id] : value.filter((v) => v !== id));
  return (
    <fieldset className="space-y-2.5">
      <legend className="mb-2 text-xs font-semibold">Roles</legend>
      <p className="text-xs text-muted-foreground">Everyone gets <b>Employee</b>; anyone with direct reports also gets <b>Reporting Manager</b>. Pick extra roles here.</p>
      {roles.map((r) => (
        <FormField key={r.id} type="checkbox" name={`role-${r.key}`} value={value.includes(r.id)} disabled={disabled || !r.assignable}
          onChange={(on) => toggle(r.id, on)}
          label={<span className="font-medium">{r.name}</span>}
          helperText={r.assignable ? r.description ?? undefined : `You can't assign ${r.name}: it has permissions you don't have.`} />
      ))}
    </fieldset>
  );
}
