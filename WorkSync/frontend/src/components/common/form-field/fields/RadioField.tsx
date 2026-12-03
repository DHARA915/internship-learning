import { cn } from '@/lib/cn';
import { FieldWrapper } from '../FieldWrapper';
import type { RadioFieldProps } from './Types';

export function RadioField({ name, id = name, label, value, onChange, onBlur, options, orientation = 'vertical', error, helperText, help, showError, required, disabled, className, look }: RadioFieldProps) {
  return (
    <FieldWrapper {...{ id, label, required, error, helperText, help, look, className, showError }}>
      <div id={id} role="radiogroup" aria-invalid={!!error || undefined} className={cn('flex gap-2', orientation === 'horizontal' ? 'flex-wrap gap-x-4' : 'flex-col')}>
        {options.map((o) => (
          <label key={o.value} className="flex items-center gap-2 text-xs">
            <input type="radio" name={name} value={o.value} checked={value === o.value} disabled={disabled || o.disabled}
              onChange={() => onChange?.(o.value, name)} onBlur={onBlur} />
            {o.label}
          </label>
        ))}
      </div>
    </FieldWrapper>
  );
}
