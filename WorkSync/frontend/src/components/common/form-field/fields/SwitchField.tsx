import { Switch } from '@/components/ui/switch';
import { FieldWrapper } from '../FieldWrapper';
import type { SwitchFieldProps } from './Types';

/** On / off toggle with the label above it (Horilla contract toggles). */
export function SwitchField({ name, id = name, label, value = false, onChange, error, helperText, help, showError, required, disabled, className, look, 'aria-label': ariaLabel }: SwitchFieldProps) {
  return (
    <FieldWrapper {...{ id, label, required, error, helperText, help, look, className, showError }}>
      <Switch id={id} checked={value} disabled={disabled} aria-label={label ? undefined : ariaLabel} onCheckedChange={(checked) => onChange?.(checked, name)} />
    </FieldWrapper>
  );
}
