import { forwardRef, type SelectHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

/** Native <select> styled like Horilla's form selects (fast, accessible, works with react-hook-form). */
export const selectVariants = cva(
  'w-full rounded-md border bg-card pl-3 pr-8 text-xs text-foreground transition-colors focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60',
  {
    variants: {
      size: { sm: 'h-8', md: 'h-9', lg: 'h-[38px]' },
      look: { form: 'border-input focus:border-primary-hover', filter: 'rounded-lg border-line-filter text-[12.5px] focus:border-primary' },
      state: { default: '', invalid: 'border-destructive focus:border-destructive' },
    },
    defaultVariants: { size: 'md', look: 'form', state: 'default' },
  },
);

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'size'>, VariantProps<typeof selectVariants> {}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(({ className, size, look, state, ...props }, ref) => (
  <select ref={ref} aria-invalid={state === 'invalid' || undefined} className={cn(selectVariants({ size, look, state }), className)} {...props} />
));
Select.displayName = 'Select';
