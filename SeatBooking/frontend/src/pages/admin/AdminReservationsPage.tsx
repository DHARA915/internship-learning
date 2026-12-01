import { useMemo, useState } from 'react';
import { Armchair, IndianRupee, RefreshCw, Ticket, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { FormField } from '@/components/form-field/FormField';
import { cn } from '@/lib/utils';
import { CATEGORY_BY_VALUE } from '@/features/admin/seat-maps/categories';
import { useAdminEvents } from '@/features/admin/events/hooks/useAdminEvents';
import { useAdminReservations } from '@/features/admin/reservations/hooks/useAdminReservations';
import { BookingStatusBadge } from '@/features/bookings/components/BookingStatusBadge';
import type { Booking } from '@/features/bookings/types';
import { formatEventDate, formatEventTime, formatPrice } from '@/features/events/format';

const ALL = 'all';
type Tab = 'all' | 'confirmed' | 'cancelled';
const TABS: { value: Tab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'cancelled', label: 'Cancelled' },
];

/** Booking + flat text fields, so the table's search box can look in customer and event too. */
type Row = Booking & { customerName: string; customerEmail: string; eventTitle: string; seatLabels: string };

const bookedAt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export default function AdminReservationsPage() {
  const [eventId, setEventId] = useState(ALL);
  const [tab, setTab] = useState<Tab>('all');

  const { data: bookings = [], isLoading, isError, error, refetch, isFetching } = useAdminReservations({ eventId: eventId === ALL ? undefined : eventId });
  const { data: events = [] } = useAdminEvents();

  const rows = useMemo<Row[]>(
    () => bookings.map((b) => ({
      ...b,
      customerName: b.user.name,
      customerEmail: b.user.email,
      eventTitle: b.event.title,
      seatLabels: b.seats.map((s) => s.label).join(', '),
    })),
    [bookings],
  );

  // figures for the cards: cancelled bookings do not count as sold
  const stats = useMemo(() => {
    const confirmed = rows.filter((r) => r.status === 'confirmed');
    return {
      total: rows.length,
      confirmed: confirmed.length,
      cancelled: rows.length - confirmed.length,
      seats: confirmed.reduce((n, r) => n + r.seatCount, 0),
      revenue: confirmed.reduce((n, r) => n + r.totalAmount, 0),
    };
  }, [rows]);

  const visible = useMemo(() => (tab === 'all' ? rows : rows.filter((r) => r.status === tab)), [rows, tab]);
  const count: Record<Tab, number> = { all: stats.total, confirmed: stats.confirmed, cancelled: stats.cancelled };

  const columns: DataTableColumn<Row>[] = [
    {
      key: 'code', header: 'Booking', isSort: true,
      cell: (r) => (
        <div>
          <p className="font-mono text-sm font-bold tracking-wider">{r.code}</p>
          <p className="text-xs text-muted-foreground">{bookedAt.format(new Date(r.createdAt))}</p>
        </div>
      ),
    },
    {
      key: 'customerName', header: 'Customer', isSort: true,
      cell: (r) => (
        <div className="min-w-0">
          <p className="font-medium">{r.customerName}</p>
          <p className="truncate text-sm text-muted-foreground">{r.customerEmail}</p>
        </div>
      ),
    },
    {
      key: 'eventTitle', header: 'Event', isSort: true,
      cell: (r) => (
        <div className="min-w-0">
          <p className="font-medium">{r.eventTitle}</p>
          <p className="text-sm text-muted-foreground">{formatEventDate(r.event.startsAt)}, {formatEventTime(r.event.startsAt)}</p>
          <p className="truncate text-xs text-muted-foreground">{r.event.venue.name}, {r.event.venue.city} · {r.event.seatMap.name}</p>
        </div>
      ),
    },
    {
      key: 'seatCount', header: 'Seats', isSort: true,
      cell: (r) => (
        <ul className="flex max-w-56 flex-wrap gap-1" aria-label={`${r.seatCount} seats`}>
          {r.seats.map((s) => (
            <li key={s.eventSeatId} className={cn('rounded-md border px-1.5 text-xs font-bold', CATEGORY_BY_VALUE[s.category].className, r.status === 'cancelled' && 'opacity-50 line-through')}>
              {s.label}
            </li>
          ))}
        </ul>
      ),
    },
    { key: 'totalAmount', header: 'Total', isSort: true, align: 'right', cell: (r) => <span className={cn('font-semibold tabular-nums', r.status === 'cancelled' && 'text-muted-foreground line-through')}>{formatPrice(r.totalAmount)}</span> },
    { key: 'status', header: 'Status', cell: (r) => <BookingStatusBadge booking={r} /> },
  ];

  return (
    <>
      <PageHeader
        title="Reservations"
        description="Every booking made by your customers."
        actions={<Button variant="outline" onClick={() => refetch()} disabled={isFetching}><RefreshCw className={cn(isFetching && 'animate-spin')} />Refresh</Button>}
      />

      {/* no cards while the list could not load: "0" would look like real figures */}
      {!isError && <div className="mb-6 grid grid-cols-2 gap-3 tablet:gap-4 desktop:grid-cols-4">
        <StatCard label="Bookings" value={String(stats.confirmed)} hint={`${stats.total} in total`} icon={Ticket} />
        <StatCard label="Seats sold" value={String(stats.seats)} hint="in confirmed bookings" icon={Armchair} />
        <StatCard label="Revenue" value={formatPrice(stats.revenue)} hint="confirmed bookings" icon={IndianRupee} />
        <StatCard label="Cancelled" value={String(stats.cancelled)} hint="by customers or events" icon={XCircle} />
      </div>}

      <div className="mb-4 flex flex-col gap-3 tablet:flex-row tablet:items-center tablet:justify-between">
        <div role="tablist" aria-label="Filter by status" className="flex gap-1 rounded-xl bg-tertiary p-1">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={tab === t.value}
              onClick={() => setTab(t.value)}
              className={cn(
                'flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring tablet:flex-none',
                tab === t.value ? 'bg-card text-brand shadow-sm' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t.label}<span className="rounded-full bg-line px-1.5 text-xs tabular-nums">{count[t.value]}</span>
            </button>
          ))}
        </div>
        <FormField
          type="select"
          name="event-filter"
          aria-label="Filter by event"
          value={eventId}
          onChange={setEventId}
          className="tablet:w-80"
          options={[
            { label: 'All events', value: ALL },
            ...events.map((e) => ({ label: `${e.title} · ${formatEventDate(e.startsAt)}`, value: e.id })),
          ]}
        />
      </div>

      {isLoading && <p role="status" className="rounded-2xl bg-card p-10 text-center text-muted-foreground shadow-sm">Loading reservations…</p>}

      {isError && (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-card p-10 text-center shadow-sm">
          <p className="text-danger">{error instanceof Error ? error.message : 'Could not load reservations'}</p>
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}><RefreshCw />Try again</Button>
        </div>
      )}

      {!isLoading && !isError && (
        <DataTable
          columns={columns}
          data={visible}
          getRowKey={(r) => r.id}
          caption="Reservations"
          minWidth={960}
          searchFields={['code', 'customerName', 'customerEmail', 'eventTitle', 'seatLabels']}
          searchPlaceholder="Search code, customer, event or seat"
          pageSize={10}
          emptyMessage={tab === 'all' && eventId === ALL ? 'No bookings yet. They appear here as soon as customers book seats.' : 'No bookings match these filters.'}
        />
      )}
    </>
  );
}
