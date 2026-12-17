import { cn } from '@/lib/cn';
import type { CheckboxFieldProps } from './Types';

/**
 * Checkbox with its label on the right. With no `label` it is the bare box (a table's row or Select All checkbox, a list item's tick): give it an
 * `aria-label`, and `indeterminate` for the "some selected" dash. `inputClassName` styles the box itself, `className` the wrapper.
 */
export function CheckboxField({ name, id = name, label, value = false, onChange, onBlur, error, helperText, required, disabled, className, inputClassName, indeterminate, inputRef, 'aria-label': ariaLabel }: CheckboxFieldProps) {
  const input = (
    <input type="checkbox" id={label ? id : undefined} name={name} checked={value} disabled={disabled} aria-label={label ? undefined : ariaLabel} aria-invalid={!!error || undefined}
      className={inputClassName} onChange={(event) => onChange?.(event.target.checked, name)} onBlur={onBlur}
      ref={(element) => { if (element) element.indeterminate = !!indeterminate; inputRef?.(element); }} />
  );
  return (
    <div className={cn('min-w-0', className)}>
      {label
        ? <label htmlFor={id} className="flex items-center gap-2 text-xs">{input}{label}{required && <span className="ml-0.5 text-primary">*</span>}</label>
        : input}
      {error ? <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-destructive">{error}</p>
        : helperText && <p className="mt-1 text-xs text-muted-foreground">{helperText}</p>}
    </div>
  );
}
