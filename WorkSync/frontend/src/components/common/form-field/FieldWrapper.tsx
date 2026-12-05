import type { ReactNode } from 'react';
import { Info } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Label } from '@/components/ui/label';
import type { FieldLook } from './fields/Types';
import { errorLook, fieldLookVariants, labelLook } from './fieldVariants';


interface FieldWrapperProps {
  /** id of the control the label points at. */
  id: string;
  label?: ReactNode;
  required?: boolean;
  error?: string;
  helperText?: string;
  help?: string;
  /** false: the control still shows as invalid but the message is rendered elsewhere. */
  showError?: boolean;
  look?: FieldLook;
  className?: string;
  children: ReactNode;
}

/** Label (+ required star, help icon) above the control, error / helper text below. Shared by every field. */
export function FieldWrapper({ id, label, required, error, helperText, help, showError = true, look = 'form', className, children }: FieldWrapperProps) {
  const star = required && <span className={cn('text-primary', look !== 'detail' && 'ml-0.5')}>*</span>;
  const helpIcon = help && <span title={help} aria-label={help} className="ml-1 inline-flex align-[-2px] text-muted-foreground"><Info className="size-3.5" /></span>;
  return (
    <div className={cn(fieldLookVariants({ look }), className)}>
      {label && (look === 'auth'
        ? <Label htmlFor={id} variant="auth">{label}{star}</Label>
        : <label htmlFor={id} className={labelLook({ look })}>{label}{star}{helpIcon}</label>)}
      {children}
      {error && showError
        ? <p id={`${id}-error`} role="alert" className={errorLook({ look })}>{error}</p>
        : !error && helperText && <p className={cn(errorLook({ look }), 'text-muted-foreground')}>{helperText}</p>}
    </div>
  );
}
