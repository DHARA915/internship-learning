import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/badge';

interface Props {
  title: string;
  subtitle?: string;
  /** A number badge next to the title (New Employees 3). */
  count?: number;
  /** "View all" link. */
  to?: string;
  /** Shown instead of the list when it is empty. */
  empty?: string;
  isEmpty?: boolean;
  children?: ReactNode;
}

/** A dashboard list panel (New Employees, Documents to Expire): header with count and "View all", rows below, an empty message. On a phone a long row wraps instead of being cut. */
export function ListCard({ title, subtitle, count, to: linkTo, empty = 'Nothing to show', isEmpty, children }: Props) {
  return (
    <section aria-label={title} className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex items-start justify-between gap-3 px-5 pt-4 pb-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            {title}
            {!!count && <Badge tone="primary" size="dot">{count}</Badge>}
          </h3>
          {subtitle && <p className="mt-0.5 text-xs text-text-soft">{subtitle}</p>}
        </div>
        {linkTo && <Link to={linkTo} className="text-xs font-semibold text-primary hover:underline">View all</Link>}
      </div>
      <div className="border-t border-border">
        {isEmpty ? <p className="px-5 py-8 text-center text-sm text-text-soft">{empty}</p> : <ul className="divide-y divide-border max-md:[&_.truncate]:whitespace-normal">{children}</ul>}
      </div>
    </section>
  );
}
