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
 * A role the viewer can't give is shown but disabled, with why under the list (it holds more than they do, or only the Super Admin gives it).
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
      {blocked.map((role) => <p key={role.id} className="text-xs text-muted-foreground">{role.assign_block}.</p>)}
    </div>
  );
}
