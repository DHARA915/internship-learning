import { useState } from 'react';
import { Building2, PencilLine, Plus, RefreshCw, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormDialog, type FieldConfig, type FormErrors, type FormValues } from '@/components/common/FormDialog';
import { ApiError } from '@/api/client';
import { serverFieldErrors, zodFieldErrors } from '@/lib/form-errors';
import { VenueThumb } from '@/features/admin/venues/components/VenueThumb';
import { useCreateVenue, useDeleteVenue, useUpdateVenue, useVenues } from '@/features/admin/venues/hooks/useVenues';
import { venueFormSchema } from '@/features/admin/venues/venue.schema';
import type { Venue } from '@/features/admin/venues/types';

// The modal is generic: these field definitions are all it needs.
const VENUE_FIELDS: FieldConfig[] = [
  { name: 'name', label: 'Venue name', placeholder: 'e.g. PVR Icon', required: true },
  { name: 'city', label: 'City', placeholder: 'e.g. Mumbai', required: true },
  { name: 'address', label: 'Address', type: 'textarea', placeholder: 'Street, area, landmark', span: 2 },
  { name: 'imageUrl', label: 'Image URL', type: 'url', placeholder: 'https://...', helperText: 'Optional. Link to a picture of the venue', span: 2 },
];

const EMPTY: FormValues = { name: '', city: '', address: '', imageUrl: '' };

const formatDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function AdminVenuesPage() {
  // Data and actions come from the hooks (loading, caching, refetch after changes)
  const { data: venues = [], isLoading, isError, error, refetch, isFetching } = useVenues();
  const createVenue = useCreateVenue();
  const updateVenue = useUpdateVenue();
  const deleteVenue = useDeleteVenue();

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Venue | null>(null);
  const [deleting, setDeleting] = useState<Venue | null>(null);
  const [values, setValues] = useState<FormValues>(EMPTY);
  const [errors, setErrors] = useState<FormErrors>({});

  const openCreate = () => { setEditing(null); setValues(EMPTY); setErrors({}); setOpen(true); };
  const openEdit = (v: Venue) => {
    setEditing(v);
    setValues({ name: v.name, city: v.city, address: v.address ?? '', imageUrl: v.imageUrl ?? '' });
    setErrors({});
    setOpen(true);
  };

  // returns false to keep the dialog open
  const save = async () => {
    const parsed = venueFormSchema.safeParse(values);
    if (!parsed.success) { setErrors(zodFieldErrors(parsed.error)); return false; }

    try {
      if (editing) await updateVenue.mutateAsync({ id: editing.id, input: parsed.data });
      else await createVenue.mutateAsync(parsed.data);
    } catch (e) {
      const fieldErrors = serverFieldErrors(e);
      if (fieldErrors) setErrors(fieldErrors);
      else if (e instanceof ApiError && e.status === 409) setErrors({ name: e.message }); // duplicate name in this city
      else toast.error(e instanceof Error ? e.message : 'Could not save the venue');
      return false;
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      await deleteVenue.mutateAsync(deleting.id);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not delete the venue');
      return false;
    }
  };

  const columns: DataTableColumn<Venue>[] = [
    {
      key: 'name', header: 'Venue', isSort: true,
      cell: (v) => (
        <div className="flex items-center gap-4">
          <VenueThumb url={v.imageUrl} name={v.name} />
          <div className="min-w-0">
            <p className="font-semibold leading-snug">{v.name}</p>
            <p className="max-w-xs truncate text-muted-foreground">{v.address || 'No address'}</p>
          </div>
        </div>
      ),
    },
    { key: 'city', header: 'City', isSort: true, cell: (v) => v.city },
    { key: 'createdAt', header: 'Added', isSort: true, cell: (v) => formatDate(v.createdAt) },
    {
      key: 'actions', header: 'Actions', srOnlyHeader: true, align: 'right', headerClassName: 'w-28',
      cell: (v) => (
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" size="icon" aria-label={`Edit ${v.name}`} onClick={() => openEdit(v)}><PencilLine /></Button>
          <Button variant="destructive" size="icon" aria-label={`Delete ${v.name}`} onClick={() => setDeleting(v)}><Trash2 /></Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Venues"
        description="Cinemas, theatres and halls where your events take place."
        actions={<Button size="lg" onClick={openCreate}><Plus />New venue</Button>}
      />

      {isLoading && <p role="status" className="rounded-2xl bg-card p-10 text-center text-muted-foreground shadow-sm">Loading venues…</p>}

      {isError && (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-2xl bg-card p-10 text-center shadow-sm">
          <p className="text-danger">{error instanceof Error ? error.message : 'Could not load venues'}</p>
          <Button variant="outline" onClick={() => refetch()} disabled={isFetching}><RefreshCw />Try again</Button>
        </div>
      )}

      {!isLoading && !isError && (
        <DataTable
          columns={columns}
          data={venues}
          getRowKey={(v) => v.id}
          caption="Venues"
          minWidth={640}
          searchFields={['name', 'city', 'address']}
          searchPlaceholder="Search venues"
          pageSize={10}
          emptyMessage="No venues yet. Click “New venue” to add your first one."
        />
      )}

      <FormDialog
        open={open}
        onOpenChange={setOpen}
        icon={editing ? <PencilLine /> : <Building2 />}
        title={editing ? 'Edit venue' : 'New venue'}
        description={editing ? 'Update the venue details.' : 'Add a place where events are held.'}
        saveLabel={editing ? 'Save changes' : 'Create venue'}
        fields={VENUE_FIELDS}
        values={values}
        errors={errors}
        onChange={(name, v) => { setValues((p) => ({ ...p, [name]: v })); setErrors((p) => ({ ...p, [name]: undefined })); }}
        onSubmit={save}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => { if (!o) setDeleting(null); }}
        icon={Trash2}
        variant="danger"
        title="Delete venue?"
        confirmLabel="Delete venue"
        description={deleting && <><span className="font-medium text-foreground">{deleting.name}</span> in {deleting.city} will be removed permanently.</>}
        onConfirm={remove}
      />
    </>
  );
}