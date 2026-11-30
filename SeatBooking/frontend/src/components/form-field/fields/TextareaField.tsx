import { Textarea } from '@/components/ui/textarea';
import { FieldWrapper, messageId } from '../FieldWrapper';
import { useFieldId } from '../useFieldId';
import type { TextareaFieldProps } from '../types';

export function TextareaField({
  name, label, value = '', onChange, onBlur, placeholder, rows = 3, maxLength,
  error, helperText, required, disabled, className, variant, size, 'aria-label': ariaLabel,
}: TextareaFieldProps) {
  const id = useFieldId(name);
  // show a counter when there is a limit and no helper text of its own
  const counter = maxLength !== undefined ? `${value.length}/${maxLength}` : undefined;

  return (
    <FieldWrapper {...{ id, label, required, error, className }} helperText={helperText ?? counter}>
      <Textarea
        id={id}
        name={name}
        rows={rows}
        value={value}
        maxLength={maxLength}
        variant={variant}
        size={size}
        invalid={!!error}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-required={required || undefined}
        aria-describedby={error || helperText || counter ? messageId(id) : undefined}
        onChange={(e) => onChange?.(e.target.value, name)}
        onBlur={onBlur}
      />
    </FieldWrapper>
  );
}
