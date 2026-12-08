import { FormField } from '@/components/common/form-field';
import type { AssignableRole } from '../types/account.types';

interface Props {
  roles: AssignableRole[];
  /** The chosen role as [id], or [] for none (Employee only). */
  value: number[];
  onChange: (ids: number[]) => void;
  disabled?: boolean;
}

const NONE = '';

/**
 * One hand-picked role per login (radio buttons). Employee and Reporting Manager are added automatically on top.
 * A role the viewer couldn't grant is shown but disabled, so nobody can hand out more access than they have.
 */
export function RolePicker({ roles, value, onChange, disabled }: Props) {
  const current = value[0] ? String(value[0]) : NONE;
  const chosen = roles.find((role) => String(role.id) === current);
  const blocked = roles.filter((role) => !role.assignable);
  return (
    <div className="space-y-2.5">
      <p className="text-xs text-muted-foreground">Everyone gets <b>Employee</b>; anyone with direct reports also gets <b>Reporting Manager</b>. Pick one extra role here.</p>
      <FormField type="radio" name="role" id="account-role" label="Role" disabled={disabled} value={current}
        onChange={(currentValue) => onChange(currentValue ? [Number(currentValue)] : [])}
        options={[{ value: NONE, label: 'None (Employee only)' }, ...roles.map((role) => ({ value: String(role.id), label: role.name, disabled: !role.assignable }))]}
        helperText={chosen?.description ?? undefined} />
      {blocked.length > 0 && (
        <p className="text-xs text-muted-foreground">You can't assign {blocked.map((assignableRole) => assignableRole.name).join(', ')}: {blocked.length === 1 ? 'it has' : 'they have'} permissions you don't have.</p>
      )}
    </div>
  );
}
