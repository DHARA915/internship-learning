import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FieldWrapper, messageId } from '../FieldWrapper';
import { useFieldId } from '../useFieldId';
import type { SelectFieldProps } from '../types';

export function SelectField({
  name, label, value, onChange, onBlur, options, placeholder = 'Select an option',
  error, helperText, required, disabled, className, variant, size, 'aria-label': ariaLabel,
}: SelectFieldProps) {
  const id = useFieldId(name);

  return (
    <FieldWrapper {...{ id, label, required, error, helperText, className }}>
      <Select
        name={name}
        // Radix treats "" as "nothing selected", so the placeholder shows
        value={value || undefined}
        disabled={disabled}
        required={required}
        onValueChange={(v) => onChange?.(v, name)}
        onOpenChange={(open) => { if (!open) onBlur?.(); }}
      >
        <SelectTrigger
          id={id}
          variant={variant}
          size={size}
          invalid={!!error}
          aria-label={ariaLabel}
          aria-describedby={error || helperText ? messageId(id) : undefined}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value} disabled={o.disabled}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FieldWrapper>
  );
}
