import type { HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

export const badgeVariants = cva('inline-flex items-center gap-1.5 rounded-full font-medium', {
  variants: {
    tone: {
      neutral: 'bg-muted text-text-soft',
      primary: 'bg-primary text-primary-foreground',
      success: 'bg-success-soft text-success',
      danger: 'bg-danger-soft text-destructive',
      warning: 'bg-warning-soft text-warning',
    },
    size: { sm: 'px-2.5 py-0.5 text-xs', dot: 'h-4 min-w-4 justify-center px-1 text-[10px] leading-none' },
  },
  defaultVariants: { tone: 'neutral', size: 'sm' },
});

export const Badge = ({ className, tone, size, ...rest }: HTMLAttributes<HTMLSpanElement> & VariantProps<typeof badgeVariants>) => (
  <span className={cn(badgeVariants({ tone, size }), className)} {...rest} />
);
