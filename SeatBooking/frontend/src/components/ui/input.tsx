import * as React from 'react';
import { cn } from '@/lib/utils';
import { fieldControlVariants, type FieldControlVariants } from './field-variants';

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'>,
    Omit<FieldControlVariants, 'invalid'> {
  invalid?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, variant, size, invalid, type = 'text', ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      aria-invalid={invalid || undefined}
      className={cn(fieldControlVariants({ variant, size, invalid }), className)}
      {...props}
    />
  ),
);
Input.displayName = 'Input';
