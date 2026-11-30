import { useMemo, useState } from 'react';
import { Ban, CalendarPlus, PencilLine, Plus, RefreshCw, Rocket, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { cn } from '@/lib/utils';
import { EventFormDialog } from '@/features/admin/events/components/EventFormDialog';
import { EventStatusBadge } from '@/features/admin/events/components/EventStatusBadge';
import { useAdminEvents, useCancelEvent, useDeleteEvent, usePublishEvent } from '@/features/admin/events/hooks/useAdminEvents';
import { useSeatMaps } from '@/features/admin/seat-maps/hooks/useSeatMaps';
import { useVenues } from '@/features/admin/venues/hooks/useVenues';
import { EventImage } from '@/features/events/components/EventImage';
import { formatEventDate, formatPrice, formatTimeRange } from '@/features/events/format';
import type { Event } from '@/features/events/types';

type Tab = 'all' | 'upcoming' | 'draft' | 'past' | 'cancelled';
const TABS: { value: Tab; label: string; match: (e: Event) => boolean }[] = [
  { value: 'all', label: 'All', match: () => true },
  { value: 'upcoming', label: 'Published', match: (e) => e.status === 'published' && !e.isPast },
  { value: 'draft', label: 'Drafts', match: (e) => e.status === 'draft' },
  { value: 'past', label: 'Ended', match: (e) => e.status === 'published' && e.isPast },
  { value: 'cancelled', label: 'Cancelled', match: (e) => e.status === 'cancelled' },
];

type Action = { kind: 'publish' | 'cancel' | 'delete'; event: Event };

// what the admin may do in each state (the API enforces the same rules)
const can = {
  edit: (e: Event) => e.status !== 'cancelled' && !e.isPast,
  publish: (e: Event) => e.status === 'draft' && new Date(e.startsAt).getTime() > Date.now(),
  cancel: (e: Event) => e.status !== 'cancelled' && !e.isPast,
  delete: (e: Event) => e.status !== 'published' && e.bookedSeats === 0,
};

export default function AdminEventsPage() {
  const { data: events = [], isLoading, isError, error, refetch, isFetching } = useAdminEvents();
  const { data: venues = [] } = useVenues();
  const { data: seatMaps = [] } = useSeatMaps();
  const publishEvent = usePublishEvent();
  const cancelEvent = useCancelEvent();
  const deleteEvent = useDeleteEvent();

  const [tab, setTab] = useState<Tab>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Event | null>(null);
  const [action, setAction] = useState<Action | null>(null);

  const counts = useMemo(() => Object.fromEntries(TABS.map((t) => [t.value, events.filter(t.match).length])) as Record<Tab, number>, [events]);
  const visible = useMemo(() => events.filter(TABS.find((t) => t.value === tab)!.match), [events, tab]);

  const openCreate = () => { setEditing(null); setFormOpen(true); };
  const openEdit = (e: Event) => { setEditing(e); setFormOpen(true); };

  const runAction = async () => {
    if (!action) return;
    const { kind, event } = action;
    try {
      if (kind === 'publish') await publishEvent.mutateAsync(event.id);
      if (kind === 'cancel') await cancelEvent.mutateAsync(event.id);
      if (kind === 'delete') await deleteEvent.mutateAsync(event.id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Something went wrong');
      return false;
    }
  };

  const columns: DataTableColumn<Event>[] = [
    {
      key: 'title', header: 'Event', isSort: true,
      cell: (e) => (
        <div className="flex items-center gap-4">
          <EventImage url={e.imageUrl} title={e.title} className="h-11 w-16 shrink-0 rounded-lg" />
          <div className="min-w-0">
            <p className="font-semibold leading-snug">{e.title}</p>
            <p className="truncate text-muted-foreground">{e.venue.name}, {e.venue.city} · {e.seatMap.name}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'startsAt', header: 'When', isSort: true,
      cell: (e) => (
        <div className="whitespace-nowrap">
          <p className="font-medium">{formatEventDate(e.startsAt)}</p>
          <p className="text-muted-foreground">{formatTimeRange(e.startsAt, e.endsAt)}</p>
        </div>
      ),
    },
    {
      key: 'bookedSeats', header: 'Booked', isSort: true,
      cell: (e) => {
        const pct = e.totalSeats ? Math.round((e.bookedSeats / e.totalSeats) * 100) : 0;
        return (
          <div className="w-28">
            <p className="tabular-nums"><span className="font-semibold">{e.bookedSeats}</span> / {e.totalSeats}</p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Seats booked">
              <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
            </div>
          </div>
        );
      },
    },
    { key: 'minPrice', header: 'From', isSort: true, cell: (e) => (e.minPrice === null ? '—' : formatPrice(e.minPrice)) },
    { key: 'status', header: 'Status', cell: (e) => <EventStatusBadge event={e} /> },
    {
      key: 'actions', header: 'Actions', srOnlyHeader: true, align: 'right', headerClassName: 'w-44',
      cell: (e) => (
        <div className="flex items-center justify-end gap-2">
          {can.publish(e) && (
            <Button size="icon" aria-label={`Publish ${e.title}`} title="Publish" onClick={() => setAction({ kind: 'publish', event: e })}><Rocket /></Button>
          )}
          {can.edit(e) && (
            <Button variant="outline" size="icon" aria-label={`Edit ${e.title}`} title="Edit" onClick={() => openEdit(e)}><PencilLine /></Button>
          )}
          {can.cancel(e) && (
            <Button variant="outline" size="icon" aria-label={`Cancel ${e.title}`} title="Cancel event" onClick={() => setAction({ kind: 'cancel', event: e })}><Ban /></Button>
          )}
          {can.delete(e) && (
            <Button variant="destructive" size="icon" aria-label={`Delete ${e.title}`} title="Delete" onClick={() => setAction({ kind: 'delete', event: e })}><Trash2 /></Button>
          )}
        </div>
      ),
    },
  ];

  const confirm = action && {
    publish: {
      title: 'Publish event?', label: 'Publish', variant: 'primary' as const, icon: Rocket,
      text: <><span className="font-medium text-foreground">{action.event.title}</span> becomes visible to everyone and tickets go on sale. The hall can no longer be changed.</>,
    },
    cancel: {
      title: 'Cancel event?', label: 'Cancel event', variant: 'danger' as const, icon: Ban,
      text: <><span className="font-medium text-foreground">{action.event.title}</span> is taken off sale and the hall's time slot is freed. This cannot be undone.</>,
    },
    delete: {
      title: 'Delete event?', label: 'Delete event', variant: 'danger' as const, icon: Trash2,
      text: <><span className="font-medium text-foreground">{action.event.title}</span> will be removed permanently.</>,
    },
  }[action.kind];

  return (
    <>
      <PageHeader
        title="Events"
        description="Shows in your halls: date, time and ticket prices."
        actions={<Button size="lg" onClick={openCreate}><Plus />New event</Button>}
      />

      {isLoading && <p role="status" className="rounded-2xl bg-card p-10 text-center text-muted-foreground shadow-sm">Loading events…</p>}

      {isError && (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-card p-10 text-center shadow-sm">
          <p className="text-danger">{error instanceof Error ? error.message : 'Could not load events'}</p>
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}><RefreshCw />Try again</Button>
        </div>
      )}

      {!isLoading && !isError && (
        <>
          <div role="tablist" aria-label="Filter events" className="mb-4 flex gap-1 overflow-x-auto rounded-xl bg-tertiary p-1 tablet:w-fit">
            {TABS.map((t) => (
              <button
                key={t.value}
                type="button"
                role="tab"
                aria-selected={tab === t.value}
                onClick={() => setTab(t.value)}
                className={cn(
                  'flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  tab === t.value ? 'bg-card text-brand shadow-sm' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t.label}
                <span className="rounded-full bg-line px-1.5 text-xs tabular-nums">{counts[t.value]}</span>
              </button>
            ))}
          </div>

          <DataTable
            columns={columns}
            data={visible}
            getRowKey={(e) => e.id}
            caption="Events"
            minWidth={900}
            searchFields={['title']}
            searchPlaceholder="Search events"
            pageSize={10}
            emptyMessage={
              tab === 'all'
                ? <span className="inline-flex flex-col items-center gap-2"><CalendarPlus className="size-6 text-brand" />No events yet. Click “New event” to schedule your first show.</span>
                : 'No events here.'
            }
          />
        </>
      )}

      <EventFormDialog open={formOpen} onOpenChange={setFormOpen} event={editing} venues={venues} seatMaps={seatMaps} />

      <ConfirmDialog
        open={action !== null}
        onOpenChange={(o) => { if (!o) setAction(null); }}
        icon={confirm?.icon}
        variant={confirm?.variant}
        title={confirm?.title ?? ''}
        confirmLabel={confirm?.label}
        description={confirm?.text}
        onConfirm={runAction}
      />
    </>
  );
}
