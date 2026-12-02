import type { ReactNode } from 'react';
import type { VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import { Label, type labelVariants } from '@/components/ui/label';

interface FormFieldProps extends VariantProps<typeof labelVariants> {
  id: string;
  label: ReactNode;
  required?: boolean;
  error?: string;
  className?: string;
  /** The control. Give it id={id} and aria-describedby={`${id}-error`} when invalid. */
  children: ReactNode;
}

/** Label + control + validation message, consistently spaced. */
export function FormField({ id, label, required, error, className, variant, children }: FormFieldProps) {
  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <Label htmlFor={id} variant={variant}>
        {label}
        {required && <span className="ml-0.5 text-primary">*</span>}
      </Label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
