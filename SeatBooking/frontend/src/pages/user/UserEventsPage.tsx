import { useEffect, useMemo, useState } from 'react';
import { CalendarX2, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/common/PageHeader';
import { FormField } from '@/components/form-field/FormField';
import { EventCard } from '@/features/events/components/EventCard';
import { usePublicEvents } from '@/features/events/hooks/useEvents';

const ALL = 'all';

export default function UserEventsPage() {
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [city, setCity] = useState(ALL);

  // wait until typing pauses before asking the server
  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data: events = [], isLoading, isError, error, refetch, isFetching } = usePublicEvents({ q, city: city === ALL ? undefined : city });
  // the city list comes from the unfiltered list, so choosing a city does not remove the others
  const { data: allEvents = [] } = usePublicEvents({});
  const cities = useMemo(() => [...new Set(allEvents.map((e) => e.venue.city))].sort(), [allEvents]);

  return (
    <>
      <PageHeader title="Upcoming events" description="Movies, concerts and shows near you." />

      <div className="mb-6 flex flex-col gap-3 tablet:flex-row">
        <FormField type="search" name="event-search" aria-label="Search events" placeholder="Search by event or venue"
          value={search} onChange={setSearch} className="tablet:max-w-sm" />
        {cities.length > 1 && (
          <FormField type="select" name="city" aria-label="City" value={city} onChange={setCity} className="tablet:w-48"
            options={[{ label: 'All cities', value: ALL }, ...cities.map((c) => ({ label: c, value: c }))]} />
        )}
      </div>

      {isLoading && (
        <div className="grid gap-5 tablet:grid-cols-2 wide:grid-cols-3" role="status" aria-label="Loading events">
          {Array.from({ length: 3 }, (_, i) => <div key={i} className="h-80 animate-pulse rounded-2xl bg-card shadow-sm" />)}
        </div>
      )}

      {isError && (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-card p-10 text-center shadow-sm">
          <p className="text-danger">{error instanceof Error ? error.message : 'Could not load events'}</p>
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}><RefreshCw />Try again</Button>
        </div>
      )}

      {!isLoading && !isError && events.length === 0 && (
        <div className="flex flex-col items-center gap-2 rounded-2xl bg-card p-10 text-center shadow-sm">
          <CalendarX2 className="size-8 text-muted-foreground" />
          <p className="font-semibold">{q || city !== ALL ? 'No events match your search' : 'No upcoming events yet'}</p>
          <p className="text-sm text-muted-foreground">{q || city !== ALL ? 'Try another name or city.' : 'Check back soon.'}</p>
        </div>
      )}

      {!isLoading && !isError && events.length > 0 && (
        <div className={`grid gap-5 tablet:grid-cols-2 wide:grid-cols-3 ${isFetching ? 'opacity-70' : ''}`}>
          {events.map((e) => <EventCard key={e.id} event={e} />)}
        </div>
      )}
    </>
  );
}
