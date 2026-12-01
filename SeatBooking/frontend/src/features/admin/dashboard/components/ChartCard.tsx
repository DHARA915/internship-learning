import { useId, useState, type ReactNode } from 'react';
import { BarChart3, Table2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ChartCardProps {
  title: string;
  subtitle?: string;
  /** the chart */
  children: ReactNode;
  /** the same numbers as a table (accessible, and readable without hovering) */
  table?: ReactNode;
  className?: string;
  /** dims the content while new data loads (keeps the frame, no flash) */
  stale?: boolean;
}

/** Card around one chart, with a Chart / Table switch. */
export function ChartCard({ title, subtitle, children, table, className, stale }: ChartCardProps) {
  const [showTable, setShowTable] = useState(false);
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className={cn('flex min-w-0 flex-col gap-4 rounded-2xl bg-card p-5 shadow-sm', className)}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id={titleId} className="font-semibold tracking-tight">{title}</h2>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </div>
        {table && (
          <button
            type="button"
            onClick={() => setShowTable((v) => !v)}
            aria-pressed={showTable}
            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-line-strong px-2.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-tertiary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {showTable ? <><BarChart3 className="size-3.5" />Chart</> : <><Table2 className="size-3.5" />Table</>}
          </button>
        )}
      </div>
      <div className={cn('min-w-0 transition-opacity', stale && 'opacity-60')}>{showTable && table ? table : children}</div>
    </section>
  );
}

/** Plain, compact data table used in every chart's table view. */
export function DataTableView({ head, rows, caption }: { head: string[]; rows: (string | number)[][]; caption: string }) {
  return (
    <div className="max-h-72 overflow-auto rounded-lg border border-line">
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 bg-tertiary text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <tr>{head.map((h, i) => <th key={h} scope="col" className={cn('px-3 py-2', i > 0 && 'text-right')}>{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => <td key={j} className={cn('px-3 py-1.5', j > 0 && 'text-right tabular-nums')}>{c}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
