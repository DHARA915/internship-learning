import { forwardRef, type InputHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

export const inputVariants = cva(
  'w-full rounded-md border text-xs transition-colors duration-300 ' +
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
      /** demo = pre-filled demo credentials (green tint, as on the Horilla demo login) */
      tone: {
        default: 'bg-card text-foreground',
        demo: 'border-notice-line bg-notice text-form-label',
      },
    },
    compoundVariants: [{ tone: 'demo', state: 'default', className: 'border-notice-line focus:border-primary-hover' }],
    defaultVariants: { size: 'md', state: 'default', tone: 'default' },
  },
);

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>, VariantProps<typeof inputVariants> {}

export const Input = forwardRef<HTMLInputElement, InputProps>(({ className, size, state, tone, ...props }, ref) => (
  <input
    ref={ref}
    aria-invalid={state === 'invalid' || undefined}
    className={cn(inputVariants({ size, state, tone }), className)}
    {...props}
  />
));
Input.displayName = 'Input';
