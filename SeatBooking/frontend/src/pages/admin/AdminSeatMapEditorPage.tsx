import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, Loader2, RefreshCw, Save, Trash2, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/common/PageHeader';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormField } from '@/components/form-field/FormField';
import { ApiError } from '@/api/client';
import { serverFieldErrors, zodFieldErrors } from '@/lib/form-errors';
import { FormAlert } from '@/features/auth/components/FormAlert';
import { CategoryCounts } from '@/features/admin/seat-maps/components/CategoryCounts';
import { SeatGridEditor, type Tool } from '@/features/admin/seat-maps/components/SeatGridEditor';
import { useCreateSeatMap, useSeatMap, useUpdateSeatMap } from '@/features/admin/seat-maps/hooks/useSeatMaps';
import {
  countByCategory, emptyGrid, filledGrid, gridFromSeats, MAX_COLS, MAX_ROWS, resizeGrid, seatsFromGrid, type Grid,
} from '@/features/admin/seat-maps/layout';
import { seatMapDetailsSchema, type SeatMapDetailsValues } from '@/features/admin/seat-maps/seatMap.schema';
import type { SeatMapInput } from '@/features/admin/seat-maps/types';
import { useVenues } from '@/features/admin/venues/hooks/useVenues';

type Errors = Partial<Record<keyof SeatMapDetailsValues | 'seats', string>>;

const NEW_DETAILS: SeatMapDetailsValues = { venueId: '', name: '', stageLabel: 'Screen', rows: '8', cols: '12' };
const NEW_GRID = filledGrid(8, 12, 'regular');

/** Stable string of what would be saved, to detect unsaved changes. */
const snapshot = (d: SeatMapDetailsValues, grid: Grid) => JSON.stringify([d.venueId, d.name.trim(), d.stageLabel.trim(), seatsFromGrid(grid), grid.length, grid[0]?.length]);

export default function AdminSeatMapEditorPage() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();

  const { data: venues = [], isLoading: venuesLoading } = useVenues();
  const existing = useSeatMap(id);
  const createSeatMap = useCreateSeatMap();
  const updateSeatMap = useUpdateSeatMap();

  const [details, setDetails] = useState<SeatMapDetailsValues>(NEW_DETAILS);
  const [grid, setGrid] = useState<Grid>(NEW_GRID);
  const [tool, setTool] = useState<Tool>('regular');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string>();
  const [saved, setSaved] = useState(() => snapshot(NEW_DETAILS, NEW_GRID));
  const [loadedId, setLoadedId] = useState<string>();
  const [leaving, setLeaving] = useState(false);
  const saving = createSeatMap.isPending || updateSeatMap.isPending;

  // copy the loaded seat map into the editor once
  useEffect(() => {
    const m = existing.data;
    if (!m || loadedId === m.id) return;
    const d = { venueId: m.venueId, name: m.name, stageLabel: m.stageLabel, rows: String(m.rows), cols: String(m.cols) };
    const g = gridFromSeats(m.rows, m.cols, m.seats);
    setDetails(d); setGrid(g); setSaved(snapshot(d, g)); setLoadedId(m.id);
  }, [existing.data, loadedId]);

  // a new map: preselect the venue when there is only one
  useEffect(() => {
    if (isNew && !details.venueId && venues.length === 1) setDetails((d) => ({ ...d, venueId: venues[0]!.id }));
  }, [isNew, venues, details.venueId]);

  const dirty = snapshot(details, grid) !== saved;

  // warn before closing the tab with unsaved changes
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const counts = useMemo(() => countByCategory(grid), [grid]);
  const total = counts.regular + counts.premium + counts.vip + counts.accessible;

  const setField = (name: string, value: string) => {
    setDetails((d) => ({ ...d, [name]: value }));
    setErrors((e) => ({ ...e, [name]: undefined }));
    // resize the grid live while rows/cols are valid; seats that still fit are kept
    if (name === 'rows' || name === 'cols') {
      const n = Number(value);
      const max = name === 'rows' ? MAX_ROWS : MAX_COLS;
      if (/^\d+$/.test(value) && n >= 1 && n <= max) {
        setGrid((g) => resizeGrid(g, name === 'rows' ? n : g.length, name === 'cols' ? n : (g[0]?.length ?? 1)));
      }
    }
  };

  const fillAll = () => { setGrid(filledGrid(grid.length, grid[0]!.length, tool === 'aisle' ? 'regular' : tool)); setErrors((e) => ({ ...e, seats: undefined })); };
  const clearAll = () => setGrid(emptyGrid(grid.length, grid[0]!.length));

  const save = async () => {
    setFormError(undefined);
    const parsed = seatMapDetailsSchema.safeParse(details);
    const next: Errors = parsed.success ? {} : zodFieldErrors(parsed.error);
    if (total === 0) next.seats = 'Draw at least one seat';
    if (!parsed.success || next.seats) { setErrors(next); return; }

    const input: SeatMapInput = { ...parsed.data, seats: seatsFromGrid(grid) };
    try {
      if (isNew) {
        const created = await createSeatMap.mutateAsync(input);
        setSaved(snapshot(details, grid));
        navigate(`/admin/seat-maps/${created.id}`, { replace: true });
      } else {
        await updateSeatMap.mutateAsync({ id, input });
        setSaved(snapshot(details, grid));
      }
    } catch (e) {
      const fieldErrors = serverFieldErrors(e);
      if (fieldErrors) {
        const { seats, ...rest } = Object.fromEntries(Object.entries(fieldErrors).map(([k, v]) => [k.startsWith('seats') ? 'seats' : k, v]));
        setErrors({ ...rest, seats });
      } else if (e instanceof ApiError && e.status === 409 && /name/i.test(e.message)) setErrors({ name: e.message });
      else setFormError(e instanceof Error ? e.message : 'Could not save the seat map');
    }
  };

  const back = () => (dirty ? setLeaving(true) : navigate('/admin/seat-maps'));

  /* ---------- loading / error / no-venue states ---------- */

  if ((!isNew && existing.isLoading) || venuesLoading) {
    return <p role="status" className="rounded-2xl bg-card p-10 text-center text-muted-foreground shadow-sm">Loading…</p>;
  }
  if (!isNew && existing.isError) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-card p-10 text-center shadow-sm">
        <p className="text-danger">{existing.error instanceof Error ? existing.error.message : 'Could not load the seat map'}</p>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate('/admin/seat-maps')}><ArrowLeft />Back to seat maps</Button>
          <Button variant="outline" onClick={() => existing.refetch()}><RefreshCw />Try again</Button>
        </div>
      </div>
    );
  }
  if (isNew && venues.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-card p-10 text-center shadow-sm">
        <span className="flex size-12 items-center justify-center rounded-xl bg-brand-soft text-brand"><Building2 className="size-6" /></span>
        <h1 className="text-lg font-semibold">Add a venue first</h1>
        <p className="max-w-sm text-muted-foreground">A seat map always belongs to a venue. Create the cinema, theatre or hall, then come back to draw its seats.</p>
        <Button onClick={() => navigate('/admin/venues')}>Go to venues</Button>
      </div>
    );
  }

  /* ---------- editor ---------- */

  return (
    <>
      <Link to="/admin/seat-maps" onClick={(e) => { e.preventDefault(); back(); }} className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-brand">
        <ArrowLeft className="size-4" />Seat maps
      </Link>
      <PageHeader
        title={isNew ? 'New seat map' : details.name || 'Edit seat map'}
        description={isNew ? 'Set the grid size, then paint seats, aisles and categories.' : 'Change the layout and save. Seat labels are updated automatically.'}
        actions={
          <div className="flex items-center gap-2">
            {dirty && <span className="hidden text-sm text-muted-foreground tablet:inline">Unsaved changes</span>}
            <Button variant="outline" size="lg" onClick={back} disabled={saving}>Cancel</Button>
            <Button size="lg" onClick={save} disabled={saving || (!isNew && !dirty)}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />}
              {isNew ? 'Create seat map' : 'Save changes'}
            </Button>
          </div>
        }
      />

      <div className="grid gap-6 wide:grid-cols-[20rem_minmax(0,1fr)]">
        {/* Details */}
        <section aria-labelledby="details-title" className="flex flex-col gap-5 self-start rounded-2xl bg-card p-5 shadow-sm">
          <h2 id="details-title" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Details</h2>
          <FormField
            type="select" name="venueId" label="Venue" required placeholder="Choose a venue"
            value={details.venueId} onChange={(v) => setField('venueId', v)} error={errors.venueId}
            options={venues.map((v) => ({ label: `${v.name}, ${v.city}`, value: v.id }))}
          />
          <FormField name="name" label="Name" required placeholder="e.g. Audi 1" value={details.name} onChange={(v) => setField('name', v)} error={errors.name} />
          <FormField name="stageLabel" label="Stage label" placeholder="Screen" helperText="Shown above the seats, e.g. Screen or Stage"
            value={details.stageLabel} onChange={(v) => setField('stageLabel', v)} error={errors.stageLabel} />
          <div className="grid grid-cols-2 gap-3">
            <FormField type="number" name="rows" label="Rows" required min={1} max={MAX_ROWS} value={details.rows} onChange={(v) => setField('rows', v)} error={errors.rows} helperText={`1–${MAX_ROWS}`} />
            <FormField type="number" name="cols" label="Columns" required min={1} max={MAX_COLS} value={details.cols} onChange={(v) => setField('cols', v)} error={errors.cols} helperText={`1–${MAX_COLS}`} />
          </div>

          <div className="flex flex-col gap-2 border-t border-line pt-4">
            <p className="text-sm text-muted-foreground">Total seats</p>
            <p className="text-3xl font-extrabold tracking-tight tabular-nums">{total}</p>
            <CategoryCounts counts={counts} showEmpty />
          </div>
        </section>

        {/* Layout */}
        <section aria-labelledby="layout-title" className="flex min-w-0 flex-col gap-4 rounded-2xl bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="layout-title" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Layout</h2>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={fillAll} disabled={saving}><Wand2 />Fill all</Button>
              <Button variant="outline" size="sm" onClick={clearAll} disabled={saving}><Trash2 />Clear all</Button>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            Click or drag over cells to paint with the selected type. Paint a seat with its own type again to turn it into an aisle.
            Click a row letter to fill or clear the whole row.
          </p>

          <SeatGridEditor grid={grid} onChange={(g) => { setGrid(g); setErrors((e) => ({ ...e, seats: undefined })); }} tool={tool} onToolChange={setTool} stageLabel={details.stageLabel} disabled={saving} />

          {errors.seats && <p role="alert" className="text-sm text-danger">{errors.seats}</p>}
          <FormAlert message={formError} />
        </section>
      </div>

      <ConfirmDialog
        open={leaving}
        onOpenChange={setLeaving}
        variant="danger"
        title="Discard changes?"
        confirmLabel="Discard"
        description="Your changes to this seat map have not been saved."
        onConfirm={() => { setSaved(snapshot(details, grid)); navigate('/admin/seat-maps'); }}
      />
    </>
  );
}
