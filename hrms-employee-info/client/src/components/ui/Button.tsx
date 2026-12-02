import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

export const buttonVariants = cva(
  'relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md border transition-colors duration-200 ' +
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      variant: {
        /** Solid brand button ("Create", "Apply", "Save") */
        primary: 'border-transparent bg-primary text-white enabled:hover:bg-primary-hover',
        /** White button with pale brand outline ("Filter", "Actions", "Offline") */
        outline: 'border-primary-line bg-surface-button text-ink enabled:hover:border-primary',
        /** Brand-outlined, brand text ("Select (27)") */
        outlinePrimary: 'border-primary bg-transparent text-primary enabled:hover:bg-primary-soft',
        /** Neutral cancel button in dialogs */
        secondary: 'border-line-card bg-surface-button text-ink enabled:hover:bg-surface-head',
        /** Solid red destructive confirm */
        danger: 'border-transparent bg-danger text-white enabled:hover:bg-danger-hover',
        /** Row icon button, light (edit / download …) */
        icon: 'border-transparent bg-surface-icon text-ink-icon enabled:hover:bg-primary-soft enabled:hover:text-primary',
        /** Row icon button, red (delete / archive) */
        iconDanger: 'border-transparent bg-danger text-white enabled:hover:bg-danger-hover',
        /** Round pale-brand chip in the top header (theme, settings, help, bell) */
        chip: 'rounded-full border-transparent bg-primary-soft text-primary-fg enabled:hover:bg-primary enabled:hover:text-white',
        ghost: 'border-transparent bg-transparent text-ink-soft enabled:hover:bg-nav-tint/5 enabled:hover:text-ink',
        link: 'h-auto border-0 bg-transparent p-0 text-primary enabled:hover:underline',
        linkDanger: 'h-auto border-0 bg-transparent p-0 font-semibold text-danger-text enabled:hover:underline',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-[38px] px-5 text-xs',
        lg: 'h-10 px-5 text-base',
        toggle: 'h-[38px] w-[50px] p-0',
        row: 'h-7 w-7 p-0',
        chip: 'h-12 w-12 p-0',
        iconSm: 'h-7 w-7 p-0',
      },
      /** Selected state for list/grid toggles */
      active: { true: 'border-primary bg-primary-soft text-primary' },
    },
    compoundVariants: [
      { variant: ['link', 'linkDanger'], className: 'h-auto px-0' },
      { variant: 'outline', active: true, className: 'border-primary bg-surface-button text-primary dark:bg-primary-soft' },
    ],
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
