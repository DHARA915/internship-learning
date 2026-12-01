import { useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, CalendarX2, Clock, MapPin, RefreshCw, Ticket } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { cn } from '@/lib/utils';
import { CATEGORY_BY_VALUE } from '@/features/admin/seat-maps/categories';
import { useCreateBooking } from '@/features/bookings/hooks/useBookings';
import { ApiError } from '@/api/client';
import { EventImage } from '@/features/events/components/EventImage';
import { formatDuration, formatEventDate, formatPrice, formatTimeRange } from '@/features/events/format';
import { usePublicEvent } from '@/features/events/hooks/useEvents';
import { SeatLegend } from '@/features/booking/components/SeatLegend';
import { SeatPicker } from '@/features/booking/components/SeatPicker';
import { SelectionSummary } from '@/features/booking/components/SelectionSummary';
import { useEventSeats } from '@/features/booking/hooks/useEventSeats';
import { useSeatHolds } from '@/features/booking/hooks/useSeatHolds';
import type { EventSeat } from '@/features/booking/types';

export default function UserEventDetailPage() {
  const { id = '' } = useParams();
  const event = usePublicEvent(id);
  const seats = useEventSeats(id);
  const { hold, release } = useSeatHolds(id);
  const createBooking = useCreateBooking();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState<Set<string>>(new Set());
  // "time is up" is handled once per countdown, even if the countdown re-appears while the server catches up
  const expiredHandled = useRef<number | null>(null);
  const onExpire = (expiresAt: number) => {
    if (expiredHandled.current === expiresAt) return;
    expiredHandled.current = expiresAt;
    toast.info('Time is up: your seats were released');
    void seats.refetch();
  };

  const track = async (seatId: string, run: () => Promise<unknown>) => {
    setPending((p) => new Set(p).add(seatId));
    try { await run(); } catch { /* the hook shows the error */ } finally {
      setPending((p) => { const n = new Set(p); n.delete(seatId); return n; });
    }
  };

  const toggle = (s: EventSeat) => {
    if (s.heldByMe) return void track(s.id, () => release.mutateAsync(s.id));
    if (s.status === 'available') {
      if ((seats.data?.myHold?.seatIds.length ?? 0) >= (seats.data?.maxSeatsPerUser ?? Infinity)) {
        return void toast.error(`You can select at most ${seats.data!.maxSeatsPerUser} seats`);
      }
      void track(s.id, () => hold.mutateAsync(s.id));
    }
  };

  /**
   * Books exactly the seats shown as "yours". The server checks every hold, locks the seat rows in one
   * transaction and books them, or refuses all of them (nothing half-booked).
   */
  const confirmBooking = async () => {
    const seatIds = (seats.data?.seats ?? []).filter((s) => s.heldByMe).map((s) => s.id);
    if (seatIds.length === 0) return;
    try {
      const booking = await createBooking.mutateAsync({ eventId: id, seatIds });
      toast.success(`Booked! Your code is ${booking.code}`);
      navigate(`/bookings/${booking.id}`, { replace: true });
    } catch (e) {
      // hold expired / seat taken meanwhile: explain, close the dialog and show the current seats
      toast.error(e instanceof Error ? e.message : 'Could not complete the booking');
      void seats.refetch();
    }
  };

  const notFound = (event.error instanceof ApiError && event.error.status === 404) || (seats.error instanceof ApiError && seats.error.status === 404);

  if (notFound) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-card p-10 text-center shadow-sm">
        <CalendarX2 className="size-8 text-muted-foreground" />
        <p className="font-semibold">This event is not available</p>
        <p className="text-sm text-muted-foreground">It may have been cancelled or is no longer on sale.</p>
        <Button variant="outline" onClick={() => history.back()}><ArrowLeft />Back</Button>
      </div>
    );
  }

  if (event.isLoading || seats.isLoading) {
    return <div className="h-96 animate-pulse rounded-2xl bg-card shadow-sm" role="status" aria-label="Loading event" />;
  }

  if (event.isError || seats.isError || !event.data || !seats.data) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-card p-10 text-center shadow-sm">
        <p className="text-danger">{(event.error ?? seats.error) instanceof Error ? (event.error ?? seats.error)!.message : 'Could not load the event'}</p>
        <Button variant="outline" onClick={() => { void event.refetch(); void seats.refetch(); }}><RefreshCw />Try again</Button>
      </div>
    );
  }

  const e = event.data;
  const data = seats.data;
  const mine = data.seats.filter((s) => s.heldByMe);

  return (
    <>
      <Link to="/events" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-brand">
        <ArrowLeft className="size-4" />All events
      </Link>

      <header className="mb-6 flex flex-col gap-4 rounded-2xl bg-card p-4 shadow-sm tablet:flex-row tablet:items-center">
        <EventImage url={e.imageUrl} title={e.title} className="aspect-[16/9] w-full shrink-0 rounded-xl tablet:w-48" />
        <div className="min-w-0 space-y-2">
          <h1 className="text-2xl font-extrabold tracking-tight desktop:text-3xl">{e.title}</h1>
          <p className="flex items-center gap-2 text-muted-foreground"><MapPin className="size-4 shrink-0" />{e.venue.name}, {e.venue.city} · {e.seatMap.name}</p>
          <p className="flex items-center gap-2 text-muted-foreground"><Clock className="size-4 shrink-0" />{formatEventDate(e.startsAt)} · {formatTimeRange(e.startsAt, e.endsAt)} ({formatDuration(e.durationMinutes)})</p>
          {e.description && <p className="text-sm text-muted-foreground">{e.description}</p>}
        </div>
      </header>

      <div className="grid gap-6 desktop:grid-cols-[minmax(0,1fr)_22rem]">
        <section aria-labelledby="seats-title" className="flex min-w-0 flex-col gap-4 rounded-2xl bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="seats-title" className="text-lg font-bold tracking-tight">Choose your seats</h2>
            <span className="text-sm text-muted-foreground">Seats are held for {data.holdSeconds >= 120 ? `${Math.round(data.holdSeconds / 60)} minutes` : `${data.holdSeconds} seconds`}</span>
          </div>
          {!data.open && <p role="status" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">Seat selection has closed for this event.</p>}
          <SeatLegend prices={data.prices} />
          <SeatPicker data={data} onToggle={toggle} pending={pending} disabled={!data.open} />
        </section>

        <div className="desktop:sticky desktop:top-24 desktop:self-start">
          <SelectionSummary
            seats={mine}
            expiresAt={data.myHold?.expiresAt ?? null}
            maxSeats={data.maxSeatsPerUser}
            onRemove={toggle}
            onExpire={() => data.myHold && onExpire(data.myHold.expiresAt)}
            onContinue={() => setConfirming(true)}
            busy={createBooking.isPending}
          />
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        icon={Ticket}
        title="Confirm your booking"
        confirmLabel={`Pay ${formatPrice(mine.reduce((sum, s) => sum + s.price, 0))} & book`}
        description={
          <div className="flex flex-col gap-3">
            <p><span className="font-medium text-foreground">{e.title}</span> · {formatEventDate(e.startsAt)}, {formatTimeRange(e.startsAt, e.endsAt)}</p>
            <ul className="flex flex-wrap gap-1.5">
              {mine.map((s) => (
                <li key={s.id} className={cn('rounded-md border px-2 py-0.5 text-xs font-bold', CATEGORY_BY_VALUE[s.category].className)}>{s.label}</li>
              ))}
            </ul>
            <p className="text-xs">You can cancel this booking until the event starts.</p>
          </div>
        }
        onConfirm={confirmBooking}
      />
    </>
  );
}
