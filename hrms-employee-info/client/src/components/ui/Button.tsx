import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

export const buttonVariants = cva(
  'relative inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded border font-bold transition-colors ' +
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-55',
  {
    variants: {
      variant: {
        primary: 'border-transparent bg-primary text-white enabled:hover:bg-primary-hover',
        secondary: 'border-line-strong bg-surface text-ink enabled:hover:bg-surface-muted',
        danger: 'border-transparent bg-danger text-white enabled:hover:bg-danger-hover',
        dangerOutline: 'border-danger-line bg-surface text-danger enabled:hover:bg-danger-soft',
        outline: 'border-line-strong bg-surface text-ink enabled:hover:border-primary enabled:hover:bg-primary-soft enabled:hover:text-primary',
        ghost: 'border-transparent bg-transparent font-normal text-ink-muted enabled:hover:bg-line-soft enabled:hover:text-ink',
        ghostDanger: 'border-transparent bg-transparent font-normal text-ink-muted enabled:hover:bg-danger-soft enabled:hover:text-danger',
        link: 'h-auto border-0 bg-transparent p-0 font-normal text-primary enabled:hover:underline',
      },
      size: {
        sm: 'h-7 px-2.5 font-normal',
        md: 'h-8 px-3.5',
        icon: 'h-8 w-8 p-0',
        iconSm: 'h-7 w-7 p-0',
        iconXs: 'h-5 w-5 p-0',
      },
      active: { true: 'border-primary bg-primary-soft text-primary' },
    },
    compoundVariants: [{ variant: 'link', className: 'h-auto px-0' }],
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, active, type = 'button', ...props }, ref) => (
    <button ref={ref} type={type} className={cn(buttonVariants({ variant, size, active }), className)} {...props} />
  ),
);
Button.displayName = 'Button';
