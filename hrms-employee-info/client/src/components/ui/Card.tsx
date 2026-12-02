import type { HTMLAttributes, ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/cn';

const cardVariants = cva('bg-surface shadow-card', {
  variants: {
    /** list = table/card container (rounded-md, p-2); panel = form & header cards (rounded-2xl) */
    look: { list: 'rounded-md p-2', panel: 'rounded-2xl px-6 py-5', plain: 'rounded-md' },
  },
  defaultVariants: { look: 'plain' },
});

export interface CardProps extends HTMLAttributes<HTMLDivElement>, VariantProps<typeof cardVariants> {}

export const Card = ({ className, look, ...p }: CardProps) => (
  <div className={cn(cardVariants({ look }), className)} {...p} />
);

/** Bordered form section with a grey title bar ("Basic Identity", "Contact & Address", …). */
export const Section = ({ title, children, className, id }: { title: ReactNode; children: ReactNode; className?: string; id?: string }) => (
  <section id={id} className={cn('mb-5 rounded-md border border-line-card', className)}>
    <h3 className="rounded-t-md bg-surface-head p-3 text-base font-semibold text-ink-body">{title}</h3>
    <div className="p-3">{children}</div>
  </section>
);
