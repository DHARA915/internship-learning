import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

/** Underlined tab used for both the Operations sub-nav and record-view tabs. */
export const tabVariants = cva(
  'inline-flex items-center whitespace-nowrap border-b-2 font-bold transition-colors hover:text-ink hover:no-underline',
  {
    variants: {
      active: { true: 'border-primary text-primary hover:text-primary', false: 'border-transparent text-ink-muted' },
      size: { md: 'px-3.5 py-2.5', lg: 'px-3.5 py-[11px]' },
    },
    defaultVariants: { active: false, size: 'md' },
  },
);

export interface TabProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof tabVariants> {}

export const Tab = ({ className, active, size, ...p }: TabProps) => (
  <button type="button" role="tab" aria-selected={!!active}
    className={cn(tabVariants({ active, size }), 'bg-transparent', className)} {...p} />
);

export const TabList = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div role="tablist" className={cn('flex gap-0.5 overflow-x-auto border-b border-line', className)}>{children}</div>
);
