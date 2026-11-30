import { cn } from '@/lib/utils';
import { FieldWrapper, messageId } from '../FieldWrapper';
import { useFieldId } from '../useFieldId';
import type { RadioFieldProps } from '../types';

/**
 * variant "outline" (default) shows each option as a bordered tile,
 * "ghost" shows plain radio + label rows.
 */
export function RadioField({
  name, label, value, onChange, onBlur, options, orientation = 'vertical',
  error, helperText, required, disabled, className, variant = 'outline',
}: RadioFieldProps) {
  const id = useFieldId(name);
  const tiles = variant !== 'ghost';

  return (
    <FieldWrapper {...{ id, label, required, error, helperText, className }}>
      <div
        id={id}
        role="radiogroup"
        aria-required={required || undefined}
        aria-invalid={!!error || undefined}
        aria-describedby={error || helperText ? messageId(id) : undefined}
        className={cn('flex gap-2', orientation === 'horizontal' ? 'flex-wrap' : 'flex-col')}
      >
        {options.map((o) => {
          const optionId = `${id}-${o.value}`;
          const isDisabled = disabled || o.disabled;
          return (
            <label
              key={o.value}
              htmlFor={optionId}
              className={cn(
                'flex cursor-pointer items-center gap-2.5 text-sm transition-colors',
                tiles && 'rounded-lg border border-line-strong bg-card px-3 py-2.5 hover:bg-tertiary has-[:checked]:border-brand has-[:checked]:bg-brand-soft',
                tiles && orientation === 'horizontal' && 'flex-1',
                tiles && error && 'border-danger',
                isDisabled && 'cursor-not-allowed opacity-60',
              )}
            >
              <input
                id={optionId}
                type="radio"
                name={name}
                value={o.value}
                checked={value === o.value}
                disabled={isDisabled}
                onChange={() => onChange?.(o.value, name)}
                onBlur={onBlur}
                className={cn(
                  'size-4 shrink-0 cursor-pointer appearance-none rounded-full border border-line-strong bg-card transition-all',
                  'checked:border-[5px] checked:border-brand',
                  'focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/15 disabled:cursor-not-allowed',
                )}
              />
              <span className="text-foreground">{o.label}</span>
            </label>
          );
        })}
      </div>
    </FieldWrapper>
  );
}
