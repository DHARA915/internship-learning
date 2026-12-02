import type { HTMLAttributes, ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import Icon from '../Icon';

export const badgeVariants = cva('inline-flex items-center gap-1.5 rounded-full font-medium', {
  variants: {
    tone: {
      neutral: 'bg-surface-head text-ink-soft',
      primary: 'bg-primary text-white',
      success: 'bg-success-soft text-success',
      warning: 'bg-warning-soft text-warning',
      danger: 'bg-danger-soft text-danger',
    },
    size: {
      sm: 'px-2.5 py-0.5 text-xs',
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

/** Small dot used on the Offline / Online style quick filters and on avatars. */
const dotVariants = cva('inline-block shrink-0 rounded-full', {
  variants: {
    tone: { online: 'bg-online', offline: 'bg-offline', success: 'bg-success', danger: 'bg-danger' },
    size: { sm: 'h-2.5 w-2.5', md: 'h-3 w-3' },
  },
  defaultVariants: { tone: 'online', size: 'md' },
});
export const Dot = ({ tone, size, className }: VariantProps<typeof dotVariants> & { className?: string }) => (
  <span className={cn(dotVariants({ tone, size }), className)} />
);

/** Small counter pill. */
export const CountPill = ({ children, className }: { children: ReactNode; className?: string }) => (
  <span className={cn('ml-1.5 rounded-full bg-primary-soft px-2 py-px text-xs text-primary', className)}>{children}</span>
);

/** Removable applied-filter chip. */
export const Chip = ({ children, onRemove }: { children: ReactNode; onRemove: () => void }) => (
  <span className="inline-flex items-center gap-1 rounded-full border border-primary-line bg-primary-soft py-0.5 pl-3 pr-1 text-xs text-primary">
    {children}
    <button type="button" onClick={onRemove} aria-label="Remove filter"
      className="grid place-items-center rounded-full p-0.5 hover:bg-primary/15">
      <Icon name="x" size={11} />
    </button>
  </span>
);
