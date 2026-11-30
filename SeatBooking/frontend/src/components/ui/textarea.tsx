import * as React from 'react';
import { cn } from '@/lib/utils';
import { fieldControlVariants, type FieldControlVariants } from './field-variants';

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    Omit<FieldControlVariants, 'invalid'> {
  invalid?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, variant, size, invalid, ...props }, ref) => (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      // same look as Input, but grows with rows instead of a fixed height
      className={cn(fieldControlVariants({ variant, size, invalid }), 'h-auto min-h-20 resize-y py-2', className)}
      {...props}
    />
  ),
);
Textarea.displayName = 'Textarea';
