import { Link } from 'react-router-dom';
import { Armchair, CalendarDays, MapPin } from 'lucide-react';
import { EventImage } from '@/features/events/components/EventImage';
import { formatEventDate, formatPrice, formatTimeRange } from '@/features/events/format';
import type { Booking } from '../types';
import { BookingStatusBadge } from './BookingStatusBadge';
import { CancelBookingButton } from './CancelBookingButton';

/** One booking in "My bookings". */
export function BookingCard({ booking: b }: { booking: Booking }) {
  return (
    <article className="flex flex-col gap-4 rounded-2xl bg-card p-4 shadow-sm tablet:flex-row tablet:items-center">
      <EventImage url={b.event.imageUrl} title={b.event.title} className="aspect-[16/9] w-full shrink-0 rounded-xl tablet:w-40" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-bold leading-snug tracking-tight">
            <Link to={`/bookings/${b.id}`} className="hover:text-brand hover:underline">{b.event.title}</Link>
          </h3>
          <BookingStatusBadge booking={b} />
        </div>
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays className="size-4 shrink-0" />{formatEventDate(b.event.startsAt)} · {formatTimeRange(b.event.startsAt, b.event.endsAt)}</p>
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><MapPin className="size-4 shrink-0" />{b.event.venue.name}, {b.event.venue.city} · {b.event.seatMap.name}</p>
        <p className="flex items-center gap-2 text-sm"><Armchair className="size-4 shrink-0 text-muted-foreground" />{b.seats.map((s) => s.label).join(', ')}</p>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-line pt-3 tablet:flex-col tablet:items-end tablet:border-0 tablet:pt-0">
        <div className="tablet:text-right">
          <p className="font-mono text-xs font-semibold tracking-wider text-muted-foreground">{b.code}</p>
          <p className="text-xl font-extrabold tracking-tight tabular-nums">{formatPrice(b.totalAmount)}</p>
        </div>
        {b.canCancel && <CancelBookingButton booking={b} size="sm" />}
      </div>
    </article>
  );
}
