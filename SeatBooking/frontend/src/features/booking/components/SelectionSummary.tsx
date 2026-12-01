import { Armchair, Loader2, Ticket, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { CATEGORY_BY_VALUE } from '@/features/admin/seat-maps/categories';
import { formatPrice } from '@/features/events/format';
import type { EventSeat } from '../types';
import { HoldCountdown } from './HoldCountdown';

interface SelectionSummaryProps {
  seats: EventSeat[];
  expiresAt: number | null;
  maxSeats: number;
  onRemove: (seat: EventSeat) => void;
  onExpire: () => void;
  /** opens the "confirm booking" dialog */
  onContinue: () => void;
  /** a booking request is in flight */
  busy?: boolean;
}

/** "Your seats": countdown, chosen seats with prices, total. */
export function SelectionSummary({ seats, expiresAt, maxSeats, onRemove, onExpire, onContinue, busy }: SelectionSummaryProps) {
  const total = seats.reduce((sum, s) => sum + s.price, 0);

  return (
    <aside aria-labelledby="summary-title" className="flex flex-col gap-4 rounded-2xl bg-card p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <h2 id="summary-title" className="text-lg font-bold tracking-tight">Your seats</h2>
        <span className="text-sm text-muted-foreground tabular-nums">{seats.length} / {maxSeats}</span>
      </div>

      {seats.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line-strong p-6 text-center text-sm text-muted-foreground">
          <Armchair className="size-6" />
          Tap a seat to hold it for you while you decide.
        </div>
      ) : (
        <>
          {expiresAt && <HoldCountdown expiresAt={expiresAt} onExpire={onExpire} />}
          <ul className="flex flex-col divide-y divide-line">
            {seats.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2.5">
                <span className={cn('flex h-7 min-w-10 items-center justify-center rounded-md border px-1.5 text-xs font-bold', CATEGORY_BY_VALUE[s.category].className)}>{s.label}</span>
                <span className="flex-1 text-sm text-muted-foreground">{CATEGORY_BY_VALUE[s.category].label}</span>
                <span className="text-sm font-semibold tabular-nums">{formatPrice(s.price)}</span>
                <Button variant="ghost" size="icon-sm" aria-label={`Remove seat ${s.label}`} disabled={busy} onClick={() => onRemove(s)}><X /></Button>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between border-t border-line pt-3">
            <span className="font-medium">Total</span>
            <span className="text-2xl font-extrabold tracking-tight tabular-nums">{formatPrice(total)}</span>
          </div>
        </>
      )}

      <Button size="lg" disabled={seats.length === 0 || busy} onClick={onContinue}>
        {busy ? <Loader2 className="animate-spin" /> : <Ticket />}
        {seats.length === 0 ? 'Continue to booking' : `Book ${seats.length} seat${seats.length > 1 ? 's' : ''} · ${formatPrice(total)}`}
      </Button>
    </aside>
  );
}
