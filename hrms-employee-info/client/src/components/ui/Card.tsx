import type { HTMLAttributes, ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const cardVariants = cva('rounded-md border border-line bg-surface', {
  variants: {
    padding: { none: '', md: 'p-5', section: 'px-5 pb-4' },
  },
  defaultVariants: { padding: 'none' },
});

export interface CardProps extends HTMLAttributes<HTMLDivElement>, VariantProps<typeof cardVariants> {}

export const Card = ({ className, padding, ...p }: CardProps) => (
  <div className={cn(cardVariants({ padding }), className)} {...p} />
);

/** Titled form/view section ("Basic Information", "Work Information", …). */
export const Section = ({ title, children, className }: { title: ReactNode; children: ReactNode; className?: string }) => (
  <Card padding="section" className={cn('mb-3.5', className)}>
    <h3 className="mb-4 border-b border-line py-3.5 text-md font-bold">{title}</h3>
    {children}
  </Card>
);
