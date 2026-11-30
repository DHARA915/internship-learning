import { useState, type ChangeEvent, type FocusEvent, type WheelEvent } from 'react';
import { Eye, EyeOff, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { FieldWrapper, messageId } from '../FieldWrapper';
import { useFieldId } from '../useFieldId';
import { validateInput } from '../validation';
import type { InputFieldProps, InputType } from '../types';

const DEFAULT_PLACEHOLDER: Partial<Record<InputType, string>> = {
  email: 'you@example.com',
  tel: '9876543210',
  url: 'https://example.com',
  search: 'Search…',
};

const AUTOCOMPLETE: Partial<Record<InputType, string>> = {
  email: 'email',
  password: 'current-password',
  tel: 'tel',
  url: 'url',
  search: 'off',
};

const INPUT_MODE: Partial<Record<InputType, 'email' | 'numeric' | 'decimal' | 'url' | 'search'>> = {
  email: 'email',
  tel: 'numeric',
  number: 'decimal',
  url: 'url',
  search: 'search',
};

/** input types that understand min / max */
const RANGED = new Set<InputType>(['number', 'date', 'time']);

const ICON_SIZE = { sm: 'left-2.5', default: 'left-3', lg: 'left-4' } as const;
const ICON_PAD = { sm: 'pl-8', default: 'pl-9', lg: 'pl-11' } as const;

export function InputField({
  name, label, type = 'text', value = '', onChange, onBlur, placeholder, autoComplete, leftIcon,
  error: externalError, helperText, required, disabled, className, variant, size = 'default',
  validate = false, onValidate, minLength, maxLength, min, max, step, requireStrong,
  'aria-label': ariaLabel,
}: InputFieldProps) {
  const id = useFieldId(name);
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState(false);
  const [internalError, setInternalError] = useState<string>();

  // `||` so an empty-string error from the parent doesn't hide the built-in one
  const error = externalError || internalError;
  const isPassword = type === 'password';
  const icon = type === 'search' ? <Search className="size-4" /> : leftIcon;
  const telMax = maxLength ?? 10;

  const runValidation = (next: string) => {
    if (!validate) return;
    const message = validateInput(next, { type, label, required, minLength, maxLength, min, max, requireStrong });
    setInternalError(message);
    onValidate?.(message, name);
  };

  /** clean the value while typing */
  const sanitize = (raw: string) => {
    if (type === 'tel') return raw.replace(/\D/g, '').slice(0, telMax);
    if (type === 'email' || type === 'url') return raw.trim();
    return raw;
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const next = sanitize(e.target.value);
    onChange?.(next, name);
    if (touched) runValidation(next); // after the first blur, validate live
  };

  const handleBlur = (e: FocusEvent<HTMLInputElement>) => {
    setTouched(true);
    runValidation(e.target.value);
    onBlur?.();
  };

  // stop the mouse wheel from changing a focused number input
  const handleWheel = (e: WheelEvent<HTMLInputElement>) => {
    if (type === 'number') e.currentTarget.blur();
  };

  return (
    <FieldWrapper {...{ id, label, required, error, helperText, className }}>
      <div className="relative">
        {icon && (
          <span
            className={cn(
              'pointer-events-none absolute top-1/2 -translate-y-1/2 text-muted-foreground [&_svg]:size-4',
              ICON_SIZE[size],
              error && 'text-danger',
            )}
          >
            {icon}
          </span>
        )}

        <Input
          id={id}
          name={name}
          type={isPassword && showPassword ? 'text' : type}
          value={value}
          variant={variant}
          size={size}
          invalid={!!error}
          placeholder={placeholder ?? DEFAULT_PLACEHOLDER[type]}
          disabled={disabled}
          inputMode={INPUT_MODE[type]}
          autoComplete={autoComplete ?? AUTOCOMPLETE[type]}
          maxLength={type === 'tel' ? telMax : type === 'text' ? maxLength : undefined}
          min={RANGED.has(type) ? min : undefined}
          max={RANGED.has(type) ? max : undefined}
          step={type === 'number' || type === 'time' ? step : undefined}
          aria-label={ariaLabel}
          aria-required={required || undefined}
          aria-describedby={error || helperText ? messageId(id) : undefined}
          className={cn(icon && ICON_PAD[size], isPassword && 'pr-10')}
          onChange={handleChange}
          onBlur={handleBlur}
          onWheel={handleWheel}
        />

        {isPassword && (
          <button
            type="button"
            disabled={disabled}
            onClick={() => setShowPassword((s) => !s)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            aria-pressed={showPassword}
            className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-muted-foreground transition-colors hover:bg-tertiary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </div>
    </FieldWrapper>
  );
}
