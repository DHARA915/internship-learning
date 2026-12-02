import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

/** Underlined tab (record view tabs). */
export const tabVariants = cva(
  'inline-flex items-center whitespace-nowrap border-b-2 bg-transparent px-4 py-3 text-base font-medium transition-colors',
  {
    variants: { active: { true: 'border-primary text-primary', false: 'border-transparent text-ink-soft hover:text-ink' } },
    defaultVariants: { active: false },
  },
);

export interface TabProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof tabVariants> {}

export const Tab = ({ className, active, ...p }: TabProps) => (
  <button type="button" role="tab" aria-selected={!!active} className={cn(tabVariants({ active }), className)} {...p} />
);

export const TabList = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div role="tablist" className={cn('flex gap-1 overflow-x-auto border-b border-line-card', className)}>{children}</div>
);
