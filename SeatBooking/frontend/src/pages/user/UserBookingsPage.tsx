import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Ticket } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { PageHeader } from '@/components/common/PageHeader';
import { cn } from '@/lib/utils';
import { BookingCard } from '@/features/bookings/components/BookingCard';
import { useMyBookings } from '@/features/bookings/hooks/useBookings';
import type { Booking } from '@/features/bookings/types';

type Tab = 'upcoming' | 'past';
const isUpcoming = (b: Booking) => b.status === 'confirmed' && new Date(b.event.endsAt).getTime() > Date.now();

export default function UserBookingsPage() {
  const { data: bookings = [], isLoading, isError, error, refetch, isFetching } = useMyBookings();
  const [tab, setTab] = useState<Tab>('upcoming');

  const upcoming = useMemo(
    () => bookings.filter(isUpcoming).sort((a, b) => a.event.startsAt.localeCompare(b.event.startsAt)), // soonest first
    [bookings],
  );
  const past = useMemo(() => bookings.filter((b) => !isUpcoming(b)), [bookings]); // newest booking first (API order)
  const shown = tab === 'upcoming' ? upcoming : past;

  return (
    <>
      <PageHeader title="My bookings" description="Your tickets, upcoming and past." />

      {isLoading && <div className="h-40 animate-pulse rounded-2xl bg-card shadow-sm" role="status" aria-label="Loading bookings" />}

      {isError && (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-card p-10 text-center shadow-sm">
          <p className="text-danger">{error instanceof Error ? error.message : 'Could not load your bookings'}</p>
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}><RefreshCw />Try again</Button>
        </div>
      )}

      {!isLoading && !isError && (
        <>
          <div role="tablist" aria-label="Bookings" className="mb-4 flex w-full gap-1 rounded-xl bg-tertiary p-1 tablet:w-fit">
            {([['upcoming', 'Upcoming', upcoming.length], ['past', 'Past & cancelled', past.length]] as const).map(([value, label, count]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={tab === value}
                onClick={() => setTab(value)}
                className={cn(
                  'flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring tablet:flex-none',
                  tab === value ? 'bg-card text-brand shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {label}<span className="rounded-full bg-line px-1.5 text-xs tabular-nums">{count}</span>
              </button>
            ))}
          </div>

          {shown.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl bg-card p-10 text-center shadow-sm">
              <Ticket className="size-8 text-muted-foreground" />
              <p className="font-semibold">{tab === 'upcoming' ? 'No upcoming bookings' : 'Nothing here yet'}</p>
              {tab === 'upcoming' && <Link to="/events" className={buttonVariants()}>Find an event</Link>}
            </div>
          ) : (
            <div className="flex flex-col gap-4">{shown.map((b) => <BookingCard key={b.id} booking={b} />)}</div>
          )}
        </>
      )}
    </>
  );
}
