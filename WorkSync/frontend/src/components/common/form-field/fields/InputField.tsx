import { useState } from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/common/PasswordInput';
import { FieldWrapper } from '../FieldWrapper';
import type { InputFieldProps } from './Types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Built-in check for `validate`; returns an error message or undefined. */
function check(value: string, inputFieldProps: InputFieldProps): string | undefined {
  if (value === '') return inputFieldProps.required ? 'This field is required' : undefined;
  switch (inputFieldProps.type) {
    case 'email': return EMAIL_RE.test(value) ? undefined : 'Enter a valid email address';
    case 'tel': {
      const min = inputFieldProps.minLength ?? 10, max = inputFieldProps.maxLength ?? 10;
      if (!/^\d+$/.test(value)) return 'Phone number can contain digits only';
      if (value.length < min || value.length > max) return min === max ? `Phone number must be ${min} digits` : `Phone number must be ${min}-${max} digits`;
      return undefined;
    }
    case 'url': try { new URL(value); return undefined; } catch { return 'Enter a valid URL'; }
    case 'password':
      if (value.length < (inputFieldProps.minLength ?? 8)) return `Password must be at least ${inputFieldProps.minLength ?? 8} characters`;
      if (inputFieldProps.requireStrong && !/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s])/.test(value)) return 'Use upper and lower case letters, a number and a symbol';
      return undefined;
    case 'number': {
      const parsed = Number(value);
      if (Number.isNaN(parsed)) return 'Enter a valid number';
      if (inputFieldProps.min !== undefined && parsed < Number(inputFieldProps.min)) return `Must be at least ${inputFieldProps.min}`;
      if (inputFieldProps.max !== undefined && parsed > Number(inputFieldProps.max)) return `Must be at most ${inputFieldProps.max}`;
      return undefined;
    }
    default:
      if (inputFieldProps.minLength && value.length < inputFieldProps.minLength) return `Must be at least ${inputFieldProps.minLength} characters`;
      return undefined;
  }
}

/** text / email / password / search / number / tel / url / time / date input. */
export function InputField(props: InputFieldProps) {
  const {
    name, id = name, label, type = 'text', value = '', onChange, onBlur, placeholder, error: externalError, helperText, help, showError, required, disabled,
    className, look, inputRef, size, tone, inputClassName, autoComplete, autoFocus, inputMode, minLength, maxLength, min, max, step,
    passwordToggle = true, validate = false, onValidate,
  } = props;
  const [touched, setTouched] = useState(false);
  const [internalError, setInternalError] = useState<string>();
  const error = externalError ?? internalError;

  const runCheck = (currentValue: string) => {
    if (!validate) return;
    const msg = check(currentValue, props);
    setInternalError(msg);
    onValidate?.(msg, name);
  };

  const control = {
    id, name, value, disabled, placeholder, autoComplete, autoFocus, inputMode, minLength, maxLength, min, max, step, size, tone,
    ref: inputRef,
    state: error ? 'invalid' : 'default',
    'aria-label': props['aria-label'],
    'aria-describedby': error && showError !== false ? `${id}-error` : undefined,
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
      let currentValue = event.target.value;
      if (validate && type === 'tel') currentValue = currentValue.replace(/\D/g, '');
      onChange?.(currentValue, name);
      if (touched) runCheck(currentValue);
    },
    onBlur: () => { setTouched(true); runCheck(String(value)); onBlur?.(); },
    // A scroll over a focused number field must not change its value.
    onWheel: type === 'number' ? (event: React.WheelEvent<HTMLInputElement>) => event.currentTarget.blur() : undefined,
  } as const;

  let input;
  if (type === 'password') input = <PasswordInput {...control} toggle={passwordToggle} className={inputClassName} />;
  else if (type === 'search') input = (
    <div className="relative">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input {...control} type="search" className={cn('pl-8', inputClassName)} />
    </div>
  );
  else input = <Input {...control} type={type} className={inputClassName} />;

  return <FieldWrapper {...{ id, label, required, error, helperText, help, look, className, showError }}>{input}</FieldWrapper>;
}
