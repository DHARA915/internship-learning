import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { messageId } from '../FieldWrapper';
import { useFieldId } from '../useFieldId';
import type { CheckboxFieldProps } from '../types';

export function CheckboxField({
  name, label, value = false, onChange, onBlur, error, helperText, required, disabled, className,
  'aria-label': ariaLabel,
}: CheckboxFieldProps) {
  const id = useFieldId(name);
  const message = error || helperText;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className={cn('flex w-fit cursor-pointer items-start gap-2.5', disabled && 'cursor-not-allowed opacity-60')}>
        <span className="relative mt-0.5 flex size-4 shrink-0">
          <input
            id={id}
            name={name}
            type="checkbox"
            checked={value}
            disabled={disabled}
            aria-label={ariaLabel}
            aria-invalid={!!error || undefined}
            aria-describedby={message ? messageId(id) : undefined}
            onChange={(e) => onChange?.(e.target.checked, name)}
            onBlur={onBlur}
            className={cn(
              'peer size-4 cursor-pointer appearance-none rounded border border-line-strong bg-card transition-colors',
              'checked:border-brand checked:bg-brand hover:border-brand',
              'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/15 disabled:cursor-not-allowed',
              error && 'border-danger',
            )}
          />
          <Check className="pointer-events-none absolute inset-0 m-auto size-3 text-primary-foreground opacity-0 peer-checked:opacity-100" strokeWidth={3} />
        </span>
        {label && (
          <span className="text-sm leading-5 text-foreground">
            {label}
            {required && <span className="ml-0.5 text-danger" aria-hidden>*</span>}
          </span>
        )}
      </label>
      {message && (
        <p id={messageId(id)} role={error ? 'alert' : undefined} className={cn('pl-6.5 text-xs', error ? 'text-danger' : 'text-muted-foreground')}>
          {message}
        </p>
      )}
    </div>
  );
}
