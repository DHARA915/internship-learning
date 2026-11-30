import type { ReactNode } from 'react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

interface FieldWrapperProps {
  /** id of the control, so the label and message are linked to it */
  id: string;
  label?: string;
  required?: boolean;
  error?: string;
  helperText?: string;
  className?: string;
  children: ReactNode;
}

export const messageId = (id: string) => `${id}-msg`;

/** Label + control + error/helper text. Shared by all fields. */
export function FieldWrapper({ id, label, required, error, helperText, className, children }: FieldWrapperProps) {
  const message = error || helperText;
  return (
    <div className={cn('flex w-full flex-col gap-1.5', className)}>
      {label && (
        <Label htmlFor={id}>
          {label}
          {required && <span className="ml-0.5 text-danger" aria-hidden>*</span>}
        </Label>
      )}
      {children}
      {message && (
        <p
          id={messageId(id)}
          role={error ? 'alert' : undefined}
          className={cn('text-xs leading-4', error ? 'text-danger' : 'text-muted-foreground')}
        >
          {message}
        </p>
      )}
    </div>
  );
}
