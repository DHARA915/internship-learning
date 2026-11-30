import { Link } from 'react-router-dom';
import { Armchair, ArrowRight, Clock, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Event } from '../types';
import { formatDuration, formatEventDate, formatPrice, formatTimeRange } from '../format';
import { EventImage } from './EventImage';

/** Card on the user's events page. */
export function EventCard({ event }: { event: Event }) {
  const start = new Date(event.startsAt);
  const soldOut = event.availableSeats === 0;
  const fewLeft = !soldOut && event.availableSeats <= Math.max(10, event.totalSeats * 0.1);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-sm transition-shadow focus-within:ring-2 focus-within:ring-ring hover:shadow-md">
      <div className="relative">
        <EventImage url={event.imageUrl} title={event.title} className="aspect-[16/9] w-full" />
        {/* date tile */}
        <div className="absolute left-3 top-3 flex flex-col items-center rounded-xl bg-card/95 px-2.5 py-1.5 text-center shadow-sm backdrop-blur">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-brand">{start.toLocaleString('en-IN', { month: 'short' })}</span>
          <span className="text-xl font-extrabold leading-none">{start.getDate()}</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className="text-lg font-bold leading-snug tracking-tight">
          {/* the whole card is clickable through this link's ::after */}
          <Link to={`/events/${event.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">{event.title}</Link>
        </h3>
        <ul className="space-y-1.5 text-sm text-muted-foreground">
          <li className="flex items-center gap-2"><MapPin className="size-4 shrink-0" />{event.venue.name}, {event.venue.city} · {event.seatMap.name}</li>
          <li className="flex items-center gap-2"><Clock className="size-4 shrink-0" />{formatEventDate(event.startsAt)} · {formatTimeRange(event.startsAt, event.endsAt)} ({formatDuration(event.durationMinutes)})</li>
        </ul>
        {event.description && <p className="line-clamp-2 text-sm text-muted-foreground">{event.description}</p>}

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-3">
          <div>
            <p className="text-xs text-muted-foreground">From</p>
            <p className="text-lg font-extrabold tracking-tight">{event.minPrice === null ? '—' : formatPrice(event.minPrice)}</p>
          </div>
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
              soldOut ? 'bg-danger-soft text-danger' : fewLeft ? 'bg-amber-100 text-amber-800' : 'bg-brand-soft text-brand',
            )}
          >
            <Armchair className="size-3.5" />
            {soldOut ? 'Sold out' : `${event.availableSeats} seats left`}
          </span>
        </div>
        <div className="flex items-center justify-end gap-1 text-sm font-semibold text-brand">
          Choose seats<ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </div>
      </div>
    </article>
  );
}
