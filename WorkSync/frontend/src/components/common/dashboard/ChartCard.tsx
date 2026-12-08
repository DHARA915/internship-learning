import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface Props {
  title: string;
  subtitle?: string;
  /** Right side of the header (a toggle, a link). */
  action?: ReactNode;
  /** Height of the chart area in px (default 280). */
  height?: number;
  className?: string;
  children: ReactNode;
}

/** A dashboard panel for one chart: title, subtitle, a colour strip on top (Horilla) and the chart below. */
export function ChartCard({ title, subtitle, action, className, children }: Props) {
  return (
    <section aria-label={title} className={cn('relative h-full overflow-hidden rounded-xl border border-border bg-card shadow-sm', className)}>
      <span aria-hidden className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-amber-400 to-blue-500" />
      <div className="flex items-start justify-between gap-3 px-5 pt-5">
        <div>
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {subtitle && <p className="mt-0.5 text-xs text-text-soft">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="px-5 pt-3 pb-5">{children}</div>
    </section>
  );
}
