import { useId, useState, type ReactNode } from 'react';
import { Eye, EyeOff, Search } from 'lucide-react';
import { cn } from '@/lib/utils';

export type FormFieldType =
  | 'text' | 'email' | 'password' | 'number' | 'date' | 'time' | 'search' | 'textarea' | 'select';

export interface FieldOption { label: string; value: string }

export interface FormFieldProps {
  type?: FormFieldType;
  name: string;
  label?: string;
  value?: string | number;
  onChange: (value: string) => void;
  error?: string;
  helperText?: string;
  required?: boolean;
  placeholder?: string;
  options?: FieldOption[];
  min?: number;
  disabled?: boolean;
  autoComplete?: string;
  leftIcon?: ReactNode;
  className?: string;
  'aria-label'?: string;
}

const control =
  'w-full rounded-lg border bg-card px-3 text-sm outline-none transition-colors placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60';

export function FormField({
  type = 'text', name, label, value, onChange, error, helperText, required, placeholder,
  options = [], min, disabled, autoComplete, leftIcon, className, ...rest
}: FormFieldProps) {
  const id = useId();
  const [showPassword, setShowPassword] = useState(false);
  const borderClass = error ? 'border-danger' : 'border-line-strong';
  const common = {
    id, name, disabled,
    'aria-invalid': !!error || undefined,
    'aria-describedby': error || helperText ? `${id}-msg` : undefined,
    'aria-label': rest['aria-label'],
  };

  let field: ReactNode;
  if (type === 'textarea') {
    field = (
      <textarea {...common} rows={3} placeholder={placeholder} value={value ?? ''}
        onChange={(e) => onChange(e.target.value)} className={cn(control, borderClass, 'py-2')} />
    );
  } else if (type === 'select') {
    field = (
      <select {...common} value={value ?? ''} onChange={(e) => onChange(e.target.value)}
        className={cn(control, borderClass, 'h-10')}>
        {placeholder && <option value="" disabled>{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    );
  } else {
    const isPassword = type === 'password';
    const icon = type === 'search' ? <Search className="size-4" /> : leftIcon;
    field = (
      <div className="relative">
        {icon && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{icon}</span>}
        <input {...common} type={isPassword && showPassword ? 'text' : type} min={min}
          placeholder={placeholder} autoComplete={autoComplete} value={value ?? ''}
          onChange={(e) => onChange(e.target.value)}
          className={cn(control, borderClass, 'h-10', icon && 'pl-9', isPassword && 'pr-10')} />
        {isPassword && (
          <button type="button" onClick={() => setShowPassword((s) => !s)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground">
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-medium">
          {label}{required && <span className="ml-1 text-danger" aria-hidden>*</span>}
        </label>
      )}
      {field}
      {(error || helperText) && (
        <p id={`${id}-msg`} className={cn('text-xs', error ? 'text-danger' : 'text-muted-foreground')}>{error || helperText}</p>
      )}
    </div>
  );
}
export default FormField;
