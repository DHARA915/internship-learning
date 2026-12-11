import { cn } from '@/lib/cn';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';
import { formatDate } from '@/utils/date';
import { ASSET_STATUS } from '../constants/asset.status';
import type { AssetDetail } from '../types/asset.types';

const DOT = { done: 'bg-muted-foreground', ok: 'bg-success', expired: 'bg-destructive' } as const;

/** How many items there are, how many are with employees and how many remain, the asset's status, and its life so far (bought, in use, warranty). */
export function AssetLifecycle({ asset }: { asset: AssetDetail }) {
  const status = ASSET_STATUS[asset.status];
  const figures: [string, string][] = [['Total', String(asset.total)], ['Allocated', String(asset.allocated)], ['Remaining', String(asset.available)]];
  return (
    <section aria-label="Asset lifecycle">
      <h3 className="mb-2 text-sm font-semibold">Lifecycle</h3>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {figures.map(([label, value]) => (
          <div key={label} className="rounded-md border border-border px-3 py-2"><dt className="text-xs text-text-soft">{label}</dt><dd className="text-lg font-semibold tabular-nums">{value}</dd></div>
        ))}
        <div className="rounded-md border border-border px-3 py-2"><dt className="text-xs text-text-soft">Status</dt><dd className="mt-1"><Badge tone={STATE_TONE[status.state]}>{status.label}</Badge></dd></div>
      </dl>
      <ol className="mt-3 space-y-2 border-l border-border pl-4">
        {asset.lifecycle.map((step) => (
          <li key={step.key} className="relative text-xs">
            <span aria-hidden className={cn('absolute -left-[21px] top-1 size-2.5 rounded-full', DOT[step.state])} />
            <span className="font-medium">{step.label}</span> <span className="text-text-soft">· {formatDate(step.date)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
