import type { HTMLAttributes, ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import Icon from '../Icon';

export const badgeVariants = cva('inline-flex items-center rounded-full font-bold', {
  variants: {
    tone: {
      neutral: 'bg-line-soft text-ink-muted',
      primary: 'bg-primary text-white',
      success: 'bg-success-soft text-success',
      warning: 'bg-warning-soft text-warning',
      danger: 'bg-danger-soft text-danger',
    },
    size: {
      sm: 'px-2 py-px text-xs',
      dot: 'h-4 min-w-4 justify-center px-1 text-[10px] leading-none',
    },
  },
  defaultVariants: { tone: 'neutral', size: 'sm' },
});

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export const Badge = ({ className, tone, size, ...props }: BadgeProps) => (
  <span className={cn(badgeVariants({ tone, size }), className)} {...props} />
);

const STATUS_TONE: Record<string, BadgeProps['tone']> = {
  Active: 'success', Resigned: 'warning', Terminated: 'danger', Deceased: 'danger',
};

/** Employee status pill: Active (green), Resigned (amber), Terminated/Deceased (red). */
export const StatusBadge = ({ status }: { status: string | null }) => (
  <Badge tone={STATUS_TONE[status ?? ''] ?? 'neutral'}>{status || '-'}</Badge>
);

/** Small grey counter shown next to titles ("All Employees 25"). */
export const CountPill = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span className={cn('ml-1.5 rounded-full bg-line-soft px-2 py-px text-xs text-ink-muted', className)}>{children}</span>
);

/** Removable filter chip. */
export const Chip = ({ children, onRemove }: { children: ReactNode; onRemove: () => void }) => (
  <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft py-0.5 pl-2.5 pr-1 text-sm text-primary-ink">
    {children}
    <button type="button" onClick={onRemove} aria-label="Remove filter"
      className="grid place-items-center rounded-full p-0.5 hover:bg-primary/15">
      <Icon name="x" size={11} />
    </button>
  </span>
);
