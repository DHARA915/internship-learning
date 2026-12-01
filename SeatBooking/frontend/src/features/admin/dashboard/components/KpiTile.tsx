import type { LucideIcon } from 'lucide-react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn } from '@/lib/utils';

interface KpiTileProps {
  label: string;
  value: string;
  icon: LucideIcon;
  /** % change vs the previous period (null = nothing to compare with) */
  change?: number | null;
  /** e.g. "vs previous 30 days" */
  changeLabel?: string;
  hint?: string;
  /** the dashboard's lead figure: larger */
  hero?: boolean;
}

/**
 * Stat tile: label, value, optional delta. The delta carries an arrow and the words, never colour alone
 * (green = up, red = down, gray = no change).
 */
export function KpiTile({ label, value, icon: Icon, change, changeLabel, hint, hero }: KpiTileProps) {
  const dir = change == null ? null : change > 0 ? 'up' : change < 0 ? 'down' : 'flat';
  const Arrow = dir === 'up' ? ArrowUpRight : dir === 'down' ? ArrowDownRight : Minus;

  return (
    <div className={cn('flex min-w-0 flex-col gap-1 rounded-2xl bg-card p-4 shadow-sm tablet:p-5', hero && 'col-span-2')}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted-foreground">{label}</p>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand" aria-hidden><Icon className="size-[18px]" /></span>
      </div>
      <p className={cn('font-extrabold tracking-tight', hero ? 'text-5xl' : 'text-2xl tablet:text-3xl')}>{value}</p>
      {dir && (
        <p className="flex flex-wrap items-center gap-x-1.5 text-sm">
          <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-semibold',
              dir === 'up' && 'bg-emerald-50 text-emerald-700',
              dir === 'down' && 'bg-danger-soft text-danger',
              dir === 'flat' && 'bg-tertiary text-muted-foreground',
            )}
          >
            <Arrow className="size-3.5" aria-hidden />
            <span className="sr-only">{dir === 'up' ? 'Up' : dir === 'down' ? 'Down' : 'No change'}</span>
            {dir === 'flat' ? '0%' : `${Math.abs(change!).toLocaleString('en-IN', { maximumFractionDigits: 1 })}%`}
          </span>
          <span className="text-muted-foreground">{changeLabel}</span>
        </p>
      )}
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
    </div>
  );
}
