import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

export const buttonVariants = cva(
  'relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md border transition-colors duration-300 ' +
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 disabled:pointer-events-none disabled:opacity-60 ' +
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        /** Solid brand button ("Sign In", "Create", "Save") */
        primary: 'border-transparent bg-primary text-primary-foreground hover:bg-primary-active',
        /** Pale brand button, the second action of a form ("Save And Add Another") */
        soft: 'border-transparent bg-primary/45 text-primary-foreground hover:bg-primary/60',
        /** Pale brand fill with brand text, solid on hover (card "View FAQs" / "View Policy") */
        light: 'border-transparent bg-accent text-primary hover:bg-primary hover:text-primary-foreground',
        /** White button with pale brand outline ("Filter", "Actions") */
        outline: 'border-primary-line bg-secondary text-secondary-foreground hover:border-primary',
        /** Brand outline + brand text ("Select (27)") */
        outlinePrimary: 'border-primary bg-transparent text-primary hover:bg-accent',
        /** Grey fill, no border ("Back") */
        muted: 'border-transparent bg-muted text-foreground hover:bg-border',
        /** Neutral cancel button */
        secondary: 'border-border bg-secondary text-secondary-foreground hover:bg-muted',
        destructive: 'border-transparent bg-destructive text-destructive-foreground hover:opacity-90',
        ghost: 'border-transparent bg-transparent text-text-soft hover:bg-muted hover:text-foreground',
        /** Unstyled button: no base classes at all, only the className (tabs, accordions, drop zones, icon chips). */
        bare: '',
        link: 'h-auto border-0 bg-transparent p-0 text-primary hover:underline',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        /** Horilla tab toolbar (Search / Filter / Actions / Create): 34px tall. */
        toolbar: 'h-[34px] px-4 text-xs',
        md: 'h-[38px] px-5 text-xs',
        lg: 'h-12 px-3 text-[16px] font-normal',
        icon: 'size-[38px] p-0',
        iconSm: 'size-7 p-0',
      },
      fullWidth: { true: 'w-full' },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Render the child element (e.g. a router <Link>) with button styles. */
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, fullWidth, asChild = false, type = 'button', ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        type={asChild ? undefined : type}
        className={cn(variant === 'bare' ? '' : buttonVariants({ variant, size, fullWidth }), className)}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';
