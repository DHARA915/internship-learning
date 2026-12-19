import { Badge } from '@/components/ui/badge';
import { FormField } from '@/components/common/form-field';

interface StatusToggleProps {
  active: boolean;
  /** What the row is called ("House Rent Allowance"): the switch is named after it for screen readers. */
  name: string;
  /** Someone who may edit sees the switch; everyone else sees the plain Active / Inactive badge. */
  canEdit: boolean;
  busy?: boolean;
  onChange: (active: boolean) => void;
}

/**
 * The one Active / Inactive control of a configuration list (Allowances, Salary Structures, Leave Types, Sources ...): a switch in the Status column for
 * someone who may edit, the badge for a viewer. A click on it never opens the row's details window.
 */
export function StatusToggle({ active, name, canEdit, busy, onChange }: StatusToggleProps) {
  const text = active ? 'Active' : 'Inactive';
  if (!canEdit) return <Badge tone={active ? 'success' : 'neutral'}>{text}</Badge>;
  return (
    <span className="inline-flex items-center gap-2" onClick={(event) => event.stopPropagation()}>
      <FormField type="switch" name={`status-${name}`} aria-label={`${active ? 'Make inactive' : 'Make active'} ${name}`} value={active} disabled={busy} onChange={(checked) => onChange(!!checked)} />
      <span className="text-xs text-text-soft">{text}</span>
    </span>
  );
}
