import { useBalanceLedger } from '@/hooks/queries/leave/useLeaveBalances';
import { formatDateTime } from '@/utils/date';

const REASON: Record<string, string> = { assigned: 'Assigned', carryforward: 'Carried forward', adjusted: 'Adjusted', used: 'Leave taken', refunded: 'Refunded', reset: 'Reset' };
const signed = (days: number) => (days > 0 ? `+${days}` : String(days));

/** The history of one balance in its details window: every change, who made it and the days left after it. */
export function BalanceLedger({ balanceId }: { balanceId: number }) {
  const { data: entries, isPending, isError } = useBalanceLedger(balanceId);
  return (
    <section aria-label="History">
      <h3 className="mb-2 text-sm font-semibold">History</h3>
      {isPending && <p className="text-sm text-text-soft">Loading…</p>}
      {isError && <p className="text-sm text-destructive">Could not load the history.</p>}
      {entries && entries.length === 0 && <p className="text-sm text-text-soft">No changes yet.</p>}
      {entries && entries.length > 0 && (
        <ul className="space-y-1.5">
          {entries.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md border border-border px-3 py-2 text-sm">
              <span><span className="font-medium">{REASON[entry.reason] ?? entry.reason}</span>{entry.note && <span className="text-text-soft"> · {entry.note}</span>}</span>
              <span className="flex items-center gap-3 text-xs text-text-soft">
                <span className="font-semibold tabular-nums text-foreground">{signed(entry.change_days)} days</span>
                <span className="tabular-nums">{entry.balance_after} left</span>
                <span>{entry.actor_name ?? 'System'} · {formatDateTime(entry.created_at)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
