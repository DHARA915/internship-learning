import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import type { Dashboard } from '../types';
import { money, percent } from '../chart';

type Row = Dashboard['upcomingEvents'][number];

const when = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/**
 * How full each upcoming event is: a meter list (name, bar, figure per row, bars aligned).
 * The unfilled track is a light step of the same hue; nearly sold out turns the fill amber with a label.
 */
export function OccupancyList({ events }: { events: Row[] }) {
  if (events.length === 0) {
    return <p className="flex h-28 items-center justify-center text-sm text-muted-foreground">No upcoming published events</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-line">
      {events.map((e) => {
        const almostFull = e.occupancy >= 90;
        return (
          <li key={e.id} className="grid gap-1.5 py-3 first:pt-0 last:pb-0 tablet:grid-cols-[minmax(0,1fr)_12rem_5.5rem] tablet:items-center tablet:gap-4">
            <div className="min-w-0">
              <p className="truncate font-medium">{e.title}</p>
              <p className="truncate text-xs text-muted-foreground">{when.format(new Date(e.startsAt))} · {e.venue} · {e.hall}</p>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-brand-soft"
              role="meter"
              aria-valuenow={e.bookedSeats}
              aria-valuemin={0}
              aria-valuemax={e.totalSeats}
              aria-label={`${e.title}: ${e.bookedSeats} of ${e.totalSeats} seats booked`}
            >
              <div className={cn('h-full rounded-full', almostFull ? 'bg-amber-500' : 'bg-chart-accent')} style={{ width: `${Math.min(100, e.occupancy)}%` }} />
            </div>
            <div className="flex items-baseline justify-between gap-2 tablet:block tablet:text-right">
              <p className="text-sm font-semibold tabular-nums">
                {percent(e.occupancy)}
                {almostFull && <span className="ml-1 text-xs font-medium text-amber-700">· almost full</span>}
              </p>
              <p className="text-xs text-muted-foreground tabular-nums">{e.bookedSeats}/{e.totalSeats} · {money(e.revenue)}</p>
            </div>
          </li>
        );
      })}
      <li className="pt-3"><Link to="/admin/events" className="text-sm font-medium text-brand hover:underline">All events →</Link></li>
    </ul>
  );
}
