import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Armchair, PencilLine, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormField } from '@/components/form-field/FormField';
import { CategoryCounts } from '@/features/admin/seat-maps/components/CategoryCounts';
import { useDeleteSeatMap, useSeatMaps } from '@/features/admin/seat-maps/hooks/useSeatMaps';
import type { SeatMapSummary } from '@/features/admin/seat-maps/types';
import { useVenues } from '@/features/admin/venues/hooks/useVenues';

const ALL = 'all';
const formatDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function AdminSeatMapsPage() {
  const navigate = useNavigate();
  const { data: seatMaps = [], isLoading, isError, error, refetch, isFetching } = useSeatMaps();
  const { data: venues = [] } = useVenues();
  const deleteSeatMap = useDeleteSeatMap();

  const [venueFilter, setVenueFilter] = useState(ALL);
  const [deleting, setDeleting] = useState<SeatMapSummary | null>(null);

  const visible = useMemo(
    () => (venueFilter === ALL ? seatMaps : seatMaps.filter((m) => m.venueId === venueFilter)),
    [seatMaps, venueFilter],
  );

  const remove = async () => {
    if (!deleting) return;
    try {
      await deleteSeatMap.mutateAsync(deleting.id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not delete the seat map');
      return false;
    }
  };

  const columns: DataTableColumn<SeatMapSummary>[] = [
    {
      key: 'name', header: 'Seat map', isSort: true,
      cell: (m) => (
        <div className="flex items-center gap-4">
          <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand" aria-hidden><Armchair className="size-5" /></div>
          <div className="min-w-0">
            <p className="font-semibold leading-snug">{m.name}</p>
            <p className="truncate text-muted-foreground">{m.venueName}, {m.venueCity}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'seatCount', header: 'Seats', isSort: true,
      cell: (m) => (
        <div className="flex flex-col gap-1.5">
          <span className="font-semibold tabular-nums">{m.seatCount}</span>
          <CategoryCounts counts={m.categoryCounts} />
        </div>
      ),
    },
    { key: 'rows', header: 'Grid', cell: (m) => <span className="tabular-nums text-muted-foreground">{m.rows} × {m.cols}</span> },
    { key: 'updatedAt', header: 'Updated', isSort: true, cell: (m) => formatDate(m.updatedAt) },
    {
      key: 'actions', header: 'Actions', srOnlyHeader: true, align: 'right', headerClassName: 'w-28',
      cell: (m) => (
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" size="icon" aria-label={`Edit ${m.name}`} onClick={() => navigate(`/admin/seat-maps/${m.id}`)}><PencilLine /></Button>
          <Button variant="destructive" size="icon" aria-label={`Delete ${m.name}`} onClick={() => setDeleting(m)}><Trash2 /></Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Seat maps"
        description="Seat layouts of your venues: rows, aisles and seat categories."
        actions={<Button size="lg" onClick={() => navigate('/admin/seat-maps/new')}><Plus />New seat map</Button>}
      />

      {isLoading && <p role="status" className="rounded-2xl bg-card p-10 text-center text-muted-foreground shadow-sm">Loading seat maps…</p>}

      {isError && (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-card p-10 text-center shadow-sm">
          <p className="text-danger">{error instanceof Error ? error.message : 'Could not load seat maps'}</p>
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}><RefreshCw />Try again</Button>
        </div>
      )}

      {!isLoading && !isError && (
        <>
          {venues.length > 1 && (
            <div className="mb-4 max-w-xs">
              <FormField
                type="select"
                name="venue-filter"
                aria-label="Filter by venue"
                value={venueFilter}
                onChange={setVenueFilter}
                options={[{ label: 'All venues', value: ALL }, ...venues.map((v) => ({ label: `${v.name}, ${v.city}`, value: v.id }))]}
              />
            </div>
          )}
          <DataTable
            columns={columns}
            data={visible}
            getRowKey={(m) => m.id}
            caption="Seat maps"
            minWidth={720}
            searchFields={['name', 'venueName', 'venueCity']}
            searchPlaceholder="Search seat maps"
            pageSize={10}
            emptyMessage={venueFilter === ALL ? 'No seat maps yet. Click “New seat map” to draw your first layout.' : 'This venue has no seat maps yet.'}
          />
        </>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => { if (!o) setDeleting(null); }}
        icon={Trash2}
        variant="danger"
        title="Delete seat map?"
        confirmLabel="Delete seat map"
        description={deleting && (
          <><span className="font-medium text-foreground">{deleting.name}</span> ({deleting.seatCount} seats) at {deleting.venueName} will be removed permanently.</>
        )}
        onConfirm={remove}
      />
    </>
  );
}
