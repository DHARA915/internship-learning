import { useMemo } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { CATEGORY_BY_VALUE } from '@/features/admin/seat-maps/categories';
import { formatPrice } from '@/features/events/format';
import type { EventSeat, SeatAvailability } from '../types';

interface SeatPickerProps {
  data: SeatAvailability;
  onToggle: (seat: EventSeat) => void;
  /** seat ids with a request in flight */
  pending: Set<string>;
  disabled?: boolean;
}

/** How a seat looks for this viewer. */
function seatState(s: EventSeat): 'mine' | 'available' | 'held' | 'booked' {
  if (s.status === 'booked') return 'booked';
  if (s.status === 'held') return s.heldByMe ? 'mine' : 'held';
  return 'available';
}

const STATE_CLASS = {
  mine: 'border-brand bg-brand text-primary-foreground shadow-sm ring-2 ring-brand/30',
  held: 'cursor-not-allowed border-transparent bg-seat-held text-amber-900/60',
  booked: 'cursor-not-allowed border-transparent bg-seat-booked text-muted-foreground/60',
} as const;

/** Live seat map of one event. Available seats show their category colour. */
export function SeatPicker({ data, onToggle, pending, disabled }: SeatPickerProps) {
  // grid[row][col] = seat (or undefined for an aisle)
  const grid = useMemo(() => {
    const g: (EventSeat | undefined)[][] = Array.from({ length: data.rows }, () => Array(data.cols).fill(undefined));
    for (const s of data.seats) g[s.row]![s.col] = s;
    return g;
  }, [data]);

  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-tertiary/60 p-4 tablet:p-6">
      <div className="mx-auto w-max">
        <div className="mb-6 ml-8 flex flex-col items-center gap-1.5" aria-hidden>
          <div className="h-1.5 w-full rounded-full bg-gradient-to-r from-brand/20 via-brand to-brand/20" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">{data.stageLabel}</span>
        </div>

        <div role="grid" aria-label="Seats" className="flex flex-col gap-1.5">
          {grid.map((cells, r) => {
            const rowLabel = cells.find(Boolean)?.rowLabel;
            return (
              <div key={r} role="row" className="flex items-center gap-1.5">
                <span className="w-6 shrink-0 text-center text-xs font-bold text-muted-foreground" aria-hidden>{rowLabel ?? ''}</span>
                {cells.map((s, c) => {
                  if (!s) return <span key={c} className="size-8 shrink-0" aria-hidden />;
                  const state = seatState(s);
                  const busy = pending.has(s.id);
                  const clickable = !disabled && (state === 'available' || state === 'mine');
                  const what = { mine: 'selected by you', available: 'available', held: 'held by someone else', booked: 'booked' }[state];
                  return (
                    <button
                      key={c}
                      type="button"
                      role="gridcell"
                      aria-pressed={state === 'mine'}
                      aria-disabled={!clickable || undefined}
                      aria-label={`${s.label}, ${CATEGORY_BY_VALUE[s.category].label}, ${formatPrice(s.price)}, ${what}`}
                      title={`${s.label} · ${CATEGORY_BY_VALUE[s.category].label} · ${formatPrice(s.price)}`}
                      disabled={!clickable || busy}
                      onClick={() => onToggle(s)}
                      className={cn(
                        'relative flex size-8 shrink-0 items-center justify-center rounded-t-lg rounded-b-sm border text-[11px] font-semibold tabular-nums transition-all',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
                        state === 'available' ? cn(CATEGORY_BY_VALUE[s.category].className, 'cursor-pointer hover:-translate-y-0.5 hover:shadow') : STATE_CLASS[state],
                        state === 'mine' && 'cursor-pointer',
                        disabled && state === 'available' && 'cursor-not-allowed opacity-60',
                      )}
                    >
                      {busy ? <Loader2 className="size-3.5 animate-spin" /> : s.number}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
