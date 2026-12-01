import { useState } from 'react';
import { Armchair, CalendarCheck, IndianRupee, Receipt, RefreshCw, Ticket, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/common/PageHeader';
import { cn } from '@/lib/utils';
import { CategorySplit } from '@/features/admin/dashboard/components/CategorySplit';
import { ChartCard, DataTableView } from '@/features/admin/dashboard/components/ChartCard';
import { KpiTile } from '@/features/admin/dashboard/components/KpiTile';
import { OccupancyList } from '@/features/admin/dashboard/components/OccupancyList';
import { RecentBookingsList } from '@/features/admin/dashboard/components/RecentBookingsList';
import { RevenueChart } from '@/features/admin/dashboard/components/RevenueChart';
import { VenueRevenueChart } from '@/features/admin/dashboard/components/VenueRevenueChart';
import { CATEGORY_CHART, longDate, money, moneyCompact, percent } from '@/features/admin/dashboard/chart';
import { useDashboard } from '@/features/admin/dashboard/hooks/useDashboard';
import type { RangeDays } from '@/features/admin/dashboard/types';

const RANGES: { days: RangeDays; label: string }[] = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
];

export default function AdminDashboardPage() {
  const [days, setDays] = useState<RangeDays>(30);
  const { data, isLoading, isError, error, refetch, isFetching, isPlaceholderData } = useDashboard(days);
  const vs = `vs previous ${days} days`;
  const stale = isPlaceholderData; // previous range still on screen while the new one loads

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Sales, bookings and how full your upcoming events are."
        actions={<Button variant="outline" onClick={() => refetch()} disabled={isFetching}><RefreshCw className={cn(isFetching && 'animate-spin')} />Refresh</Button>}
      />

      {/* one filter row, above everything it scopes */}
      <div role="radiogroup" aria-label="Date range" className="mb-6 flex w-full gap-1 rounded-xl bg-tertiary p-1 tablet:w-fit">
        {RANGES.map((r) => (
          <button
            key={r.days}
            type="button"
            role="radio"
            aria-checked={days === r.days}
            onClick={() => setDays(r.days)}
            className={cn(
              'h-9 flex-1 cursor-pointer rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring tablet:flex-none',
              days === r.days ? 'bg-card text-brand shadow-sm' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {r.label}
          </button>
        ))}
      </div>

      {isLoading && <div className="h-96 animate-pulse rounded-2xl bg-card shadow-sm" role="status" aria-label="Loading dashboard" />}

      {isError && !data && (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-card p-10 text-center shadow-sm">
          <p className="text-danger">{error instanceof Error ? error.message : 'Could not load the dashboard'}</p>
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}><RefreshCw />Try again</Button>
        </div>
      )}

      {data && (
        <div className="flex flex-col gap-6">
          {/* KPI row: revenue leads */}
          <div className={cn('grid grid-cols-2 gap-3 transition-opacity tablet:gap-4 wide:grid-cols-4', stale && 'opacity-60')}>
            <KpiTile hero label="Revenue" value={money(data.kpis.revenue)} icon={IndianRupee} change={data.kpis.revenueChange} changeLabel={vs}
              hint={data.kpis.revenueChange == null ? 'Confirmed bookings in this period' : undefined} />
            <KpiTile label="Tickets sold" value={data.kpis.seatsSold.toLocaleString('en-IN')} icon={Armchair} hint={`in ${data.kpis.bookings} booking${data.kpis.bookings === 1 ? '' : 's'}`} />
            <KpiTile label="Bookings" value={data.kpis.bookings.toLocaleString('en-IN')} icon={Ticket} change={data.kpis.bookingsChange} changeLabel={vs}
              hint={data.kpis.bookingsChange == null ? `Average order ${money(data.kpis.averageOrder)}` : undefined} />
            <KpiTile label="Upcoming events" value={String(data.kpis.upcomingEvents)} icon={CalendarCheck} hint={`${data.kpis.draftEvents} draft${data.kpis.draftEvents === 1 ? '' : 's'} not published`} />
            <KpiTile label="Seats filled" value={percent(data.kpis.occupancy)} icon={Armchair} hint={`${data.kpis.upcomingBooked.toLocaleString('en-IN')} of ${data.kpis.upcomingSeats.toLocaleString('en-IN')} seats, upcoming events`} />
            <KpiTile label="Average order" value={money(data.kpis.averageOrder)} icon={Receipt} hint="Revenue per confirmed booking" />
            <KpiTile label="Cancelled" value={String(data.kpis.cancelled)} icon={XCircle} hint={`${data.kpis.cancelledByEvent} because the event was cancelled`} />
          </div>

          <div className="grid gap-6 wide:grid-cols-3">
            <ChartCard
              className="wide:col-span-2"
              stale={stale}
              title="Revenue per day"
              subtitle={`Confirmed bookings, ${RANGES.find((r) => r.days === days)!.label.toLowerCase()}`}
              table={
                <DataTableView
                  caption="Revenue per day"
                  head={['Day', 'Revenue', 'Bookings', 'Seats']}
                  rows={[...data.revenueByDay].reverse().map((d) => [longDate(d.date), money(d.revenue), d.bookings, d.seats])}
                />
              }
            >
              <RevenueChart data={data.revenueByDay} />
            </ChartCard>

            <ChartCard
              stale={stale}
              title="Tickets by seat category"
              subtitle="Share of tickets sold"
              table={
                <DataTableView
                  caption="Tickets by seat category"
                  head={['Category', 'Tickets', 'Share', 'Revenue']}
                  rows={data.seatsByCategory.map((c) => {
                    const total = data.seatsByCategory.reduce((n, x) => n + x.seats, 0);
                    return [CATEGORY_CHART[c.category].label, c.seats, total ? percent((c.seats / total) * 100) : '0%', money(c.revenue)];
                  })}
                />
              }
            >
              <CategorySplit parts={data.seatsByCategory} />
            </ChartCard>
          </div>

          <div className="grid gap-6 wide:grid-cols-3">
            <ChartCard
              className="wide:col-span-2"
              title="Upcoming events: seats filled"
              subtitle="Booked seats out of all seats, soonest first"
              table={
                <DataTableView
                  caption="Upcoming events: seats filled"
                  head={['Event', 'Booked', 'Seats', 'Filled', 'Revenue']}
                  rows={data.upcomingEvents.map((e) => [e.title, e.bookedSeats, e.totalSeats, percent(e.occupancy), money(e.revenue)])}
                />
              }
            >
              <OccupancyList events={data.upcomingEvents} />
            </ChartCard>

            <ChartCard
              stale={stale}
              title="Revenue by venue"
              subtitle="Highest first"
              table={
                <DataTableView
                  caption="Revenue by venue"
                  head={['Venue', 'Revenue', 'Seats']}
                  rows={data.revenueByVenue.map((v) => [`${v.name}, ${v.city}`, moneyCompact(v.revenue), v.seats])}
                />
              }
            >
              <VenueRevenueChart venues={data.revenueByVenue} />
            </ChartCard>
          </div>

          <ChartCard title="Latest bookings">
            <RecentBookingsList bookings={data.recentBookings} />
          </ChartCard>
        </div>
      )}
    </>
  );
}
