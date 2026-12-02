import { forwardRef, type InputHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

export const inputVariants = cva(
  'w-full rounded-md border bg-card text-xs text-foreground transition-colors duration-300 ' +
    'placeholder:font-medium placeholder:text-foreground/25 focus-visible:outline-none ' +
    'disabled:cursor-not-allowed disabled:opacity-60',
  {
    variants: {
      size: {
        sm: 'h-8 px-3',
        md: 'h-9 px-3',
        lg: 'h-[42px] p-3', // auth / large forms
      },
      state: {
        default: 'border-input focus:border-primary-hover',
        invalid: 'border-destructive focus:border-destructive',
      },
    },
    defaultVariants: { size: 'md', state: 'default' },
  },
);

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>, VariantProps<typeof inputVariants> {}

export const Input = forwardRef<HTMLInputElement, InputProps>(({ className, size, state, ...props }, ref) => (
  <input
    ref={ref}
    aria-invalid={state === 'invalid' || undefined}
    className={cn(inputVariants({ size, state }), className)}
    {...props}
  />
));
Input.displayName = 'Input';
