import { useState } from 'react';
import { Search } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/common/PasswordInput';
import { FieldWrapper } from '../FieldWrapper';
import type { InputFieldProps } from './Types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Built-in check for `validate`; returns an error message or undefined. */
function check(v: string, p: InputFieldProps): string | undefined {
  if (v === '') return p.required ? 'This field is required' : undefined;
  switch (p.type) {
    case 'email': return EMAIL_RE.test(v) ? undefined : 'Enter a valid email address';
    case 'tel': {
      const min = p.minLength ?? 10, max = p.maxLength ?? 10;
      if (!/^\d+$/.test(v)) return 'Phone number can contain digits only';
      if (v.length < min || v.length > max) return min === max ? `Phone number must be ${min} digits` : `Phone number must be ${min}-${max} digits`;
      return undefined;
    }
    case 'url': try { new URL(v); return undefined; } catch { return 'Enter a valid URL'; }
    case 'password':
      if (v.length < (p.minLength ?? 8)) return `Password must be at least ${p.minLength ?? 8} characters`;
      if (p.requireStrong && !/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s])/.test(v)) return 'Use upper and lower case letters, a number and a symbol';
      return undefined;
    case 'number': {
      const n = Number(v);
      if (Number.isNaN(n)) return 'Enter a valid number';
      if (p.min !== undefined && n < Number(p.min)) return `Must be at least ${p.min}`;
      if (p.max !== undefined && n > Number(p.max)) return `Must be at most ${p.max}`;
      return undefined;
    }
    default:
      if (p.minLength && v.length < p.minLength) return `Must be at least ${p.minLength} characters`;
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

  const runCheck = (v: string) => {
    if (!validate) return;
    const msg = check(v, props);
    setInternalError(msg);
    onValidate?.(msg, name);
  };

  const control = {
    id, name, value, disabled, placeholder, autoComplete, autoFocus, inputMode, minLength, maxLength, min, max, step, size, tone,
    ref: inputRef,
    state: error ? 'invalid' : 'default',
    'aria-label': props['aria-label'],
    'aria-describedby': error && showError !== false ? `${id}-error` : undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      let v = e.target.value;
      if (validate && type === 'tel') v = v.replace(/\D/g, '');
      onChange?.(v, name);
      if (touched) runCheck(v);
    },
    onBlur: () => { setTouched(true); runCheck(String(value)); onBlur?.(); },
    // A scroll over a focused number field must not change its value.
    onWheel: type === 'number' ? (e: React.WheelEvent<HTMLInputElement>) => e.currentTarget.blur() : undefined,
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
