import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';
import * as LabelPrimitive from '@radix-ui/react-label';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

export const labelVariants = cva('select-none', {
  variants: {
    variant: {
      /** Auth screens: 14px regular, grey-700 */
      auth: 'self-start text-[14px] leading-6 text-form-label',
      /** Data forms: 12px medium */
      form: 'text-xs font-medium text-foreground',
      /** Filter drawer: 10.5px bold uppercase */
      filter: 'text-[10.5px] font-bold uppercase tracking-wide text-text-label',
    },
  },
  defaultVariants: { variant: 'form' },
});

export const Label = forwardRef<
  ElementRef<typeof LabelPrimitive.Root>,
  ComponentPropsWithoutRef<typeof LabelPrimitive.Root> & VariantProps<typeof labelVariants>
>(({ className, variant, ...props }, ref) => (
  <LabelPrimitive.Root ref={ref} className={cn(labelVariants({ variant }), className)} {...props} />
));
Label.displayName = 'Label';
