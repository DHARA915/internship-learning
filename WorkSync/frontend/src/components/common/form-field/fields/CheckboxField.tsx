import { cn } from '@/lib/cn';
import type { CheckboxFieldProps } from './Types';

/** Checkbox with its label on the right. */
export function CheckboxField({ name, id = name, label, value = false, onChange, onBlur, error, helperText, required, disabled, className, inputRef }: CheckboxFieldProps) {
  return (
    <div className={cn('min-w-0', className)}>
      <label htmlFor={id} className="flex items-center gap-2 text-xs">
        <input ref={inputRef} type="checkbox" id={id} name={name} checked={value} disabled={disabled} aria-invalid={!!error || undefined}
          onChange={(event) => onChange?.(event.target.checked, name)} onBlur={onBlur} />
        {label}{required && <span className="ml-0.5 text-primary">*</span>}
      </label>
      {error ? <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-destructive">{error}</p>
        : helperText && <p className="mt-1 text-xs text-muted-foreground">{helperText}</p>}
    </div>
  );
}
