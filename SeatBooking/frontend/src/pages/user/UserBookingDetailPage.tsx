import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, CheckCircle2, MapPin, RefreshCw, Ticket, XCircle } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ApiError } from '@/api/client';
import { CATEGORY_BY_VALUE } from '@/features/admin/seat-maps/categories';
import { BookingStatusBadge } from '@/features/bookings/components/BookingStatusBadge';
import { CancelBookingButton } from '@/features/bookings/components/CancelBookingButton';
import { useBooking } from '@/features/bookings/hooks/useBookings';
import { formatEventDate, formatPrice, formatTimeRange } from '@/features/events/format';

const dateTime = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

/** Ticket-style booking confirmation (also reachable from "My bookings"). */
export default function UserBookingDetailPage() {
  const { id = '' } = useParams();
  const { data: b, isLoading, isError, error, refetch } = useBooking(id);

  if (isLoading) return <div className="mx-auto h-96 max-w-2xl animate-pulse rounded-2xl bg-card shadow-sm" role="status" aria-label="Loading booking" />;

  if (isError || !b) {
    const missing = error instanceof ApiError && error.status === 404;
    return (
      <div role="alert" className="mx-auto flex max-w-2xl flex-col items-center gap-3 rounded-2xl bg-card p-10 text-center shadow-sm">
        <p className={missing ? 'font-semibold' : 'text-danger'}>{missing ? 'Booking not found' : error instanceof Error ? error.message : 'Could not load the booking'}</p>
        <div className="flex gap-2">
          <Link to="/bookings" className={buttonVariants({ variant: 'outline' })}><ArrowLeft />My bookings</Link>
          {!missing && <Button variant="outline" onClick={() => refetch()}><RefreshCw />Try again</Button>}
        </div>
      </div>
    );
  }

  const confirmed = b.status === 'confirmed';

  return (
    <div className="mx-auto max-w-2xl">
      <Link to="/bookings" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-brand">
        <ArrowLeft className="size-4" />My bookings
      </Link>

      <article className="overflow-hidden rounded-2xl bg-card shadow-sm">
        {/* header band */}
        <div className={cn('flex items-center gap-3 px-6 py-5 text-white', confirmed ? 'bg-brand' : 'bg-muted-foreground')}>
          {confirmed ? <CheckCircle2 className="size-7 shrink-0" /> : <XCircle className="size-7 shrink-0" />}
          <div>
            <p className="text-lg font-bold">{confirmed ? 'Booking confirmed' : b.cancelledBy === 'event' ? 'Event cancelled' : 'Booking cancelled'}</p>
            <p className="text-sm text-white/80">
              {confirmed ? 'Show this code at the entrance.' : `Cancelled on ${dateTime.format(new Date(b.cancelledAt!))}. The seats were released.`}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-5 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <h1 className="text-2xl font-extrabold tracking-tight">{b.event.title}</h1>
              <p className="flex items-center gap-2 text-muted-foreground"><CalendarDays className="size-4 shrink-0" />{formatEventDate(b.event.startsAt)} · {formatTimeRange(b.event.startsAt, b.event.endsAt)}</p>
              <p className="flex items-center gap-2 text-muted-foreground"><MapPin className="size-4 shrink-0" />{b.event.venue.name}, {b.event.venue.city} · {b.event.seatMap.name}</p>
            </div>
            <BookingStatusBadge booking={b} />
          </div>

          {/* tear line */}
          <div className="-mx-6 border-t-2 border-dashed border-line" aria-hidden />

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Booking code</p>
              <p className={cn('font-mono text-3xl font-extrabold tracking-[0.15em]', !confirmed && 'text-muted-foreground line-through')}>{b.code}</p>
            </div>
            <p className="text-sm text-muted-foreground">Booked {dateTime.format(new Date(b.createdAt))}</p>
          </div>

          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"><Ticket className="mr-1 inline size-3.5" />{b.seatCount} seat{b.seatCount > 1 ? 's' : ''}</p>
            <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
              {b.seats.map((s) => (
                <li key={s.eventSeatId} className="flex items-center gap-3 px-4 py-2.5">
                  <span className={cn('flex h-7 min-w-10 items-center justify-center rounded-md border px-1.5 text-xs font-bold', CATEGORY_BY_VALUE[s.category].className)}>{s.label}</span>
                  <span className="flex-1 text-sm text-muted-foreground">{CATEGORY_BY_VALUE[s.category].label}</span>
                  <span className="text-sm font-semibold tabular-nums">{formatPrice(s.price)}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex items-center justify-between">
            <span className="font-medium">{confirmed ? 'Total paid' : 'Total'}</span>
            <span className="text-2xl font-extrabold tracking-tight tabular-nums">{formatPrice(b.totalAmount)}</span>
          </div>

          {b.canCancel && (
            <div className="flex flex-col gap-2 border-t border-line pt-4 tablet:flex-row tablet:items-center tablet:justify-between">
              <p className="text-sm text-muted-foreground">Plans changed? You can cancel until the event starts.</p>
              <CancelBookingButton booking={b} />
            </div>
          )}
        </div>
      </article>
    </div>
  );
}
