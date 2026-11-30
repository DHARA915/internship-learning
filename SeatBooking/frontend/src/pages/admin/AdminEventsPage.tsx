import { useState } from 'react';
import { CalendarPlus, PencilLine, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/common/PageHeader';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormDialog, type FieldConfig, type FormErrors, type FormValues } from '@/components/common/FormDialog';

interface EventRow { id: string; title: string; venue: string; date: string; capacity: number; booked: number; status: 'draft' | 'published' | 'closed' }

// TODO: replace with TanStack Query hooks once the events API exists.
const INITIAL: EventRow[] = [
  { id: '1', title: 'Dune: Part Three', venue: 'PVR Icon', date: '2026-12-12', capacity: 200, booked: 116, status: 'published' },
  { id: '2', title: 'Arijit Singh Live', venue: 'DY Patil Stadium', date: '2026-12-18', capacity: 5000, booked: 4688, status: 'published' },
  { id: '3', title: 'Jazz at Dusk', venue: 'Blue Frog', date: '2026-12-26', capacity: 150, booked: 0, status: 'draft' },
];

// The modal is generic: these field definitions are all it needs.
const EVENT_FIELDS: FieldConfig[] = [
  { name: 'title', label: 'Event title', placeholder: 'e.g. Dune: Part Three', required: true, span: 2 },
  { name: 'venue', label: 'Venue', required: true },
  { name: 'date', label: 'Date', type: 'date', required: true },
  { name: 'capacity', label: 'Capacity', type: 'number', min: 1, required: true, helperText: 'Total seats available' },
  { name: 'status', label: 'Status', type: 'select', options: [
    { label: 'Draft', value: 'draft' }, { label: 'Published', value: 'published' }, { label: 'Closed', value: 'closed' },
  ] },
];

const DEFAULTS: FormValues = { status: 'draft' };
const BADGE = { published: ['active', 'Published'], closed: ['inactive', 'Closed'], draft: ['option', 'Draft'] } as const;

function validate(v: FormValues): FormErrors {
  const e: FormErrors = {};
  if (!String(v.title ?? '').trim()) e.title = 'Event title is required';
  if (!String(v.venue ?? '').trim()) e.venue = 'Venue is required';
  if (!v.date) e.date = 'Date is required';
  if (!(Number(v.capacity) >= 1)) e.capacity = 'Capacity must be at least 1';
  return e;
}

export default function AdminEventsPage() {
  const [events, setEvents] = useState(INITIAL);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<EventRow | null>(null);
  const [deleting, setDeleting] = useState<EventRow | null>(null);
  const [values, setValues] = useState<FormValues>(DEFAULTS);
  const [errors, setErrors] = useState<FormErrors>({});

  const openCreate = () => { setEditing(null); setValues(DEFAULTS); setErrors({}); setOpen(true); };
  const openEdit = (e: EventRow) => { setEditing(e); setValues({ ...e }); setErrors({}); setOpen(true); };

  const save = () => {
    const errs = validate(values);
    setErrors(errs);
    if (Object.keys(errs).length) return false;
    const row = { title: String(values.title).trim(), venue: String(values.venue).trim(), date: values.date, capacity: Number(values.capacity), status: values.status } as const;
    setEvents((prev) => editing
      ? prev.map((e) => (e.id === editing.id ? { ...e, ...row } : e))
      : [{ id: crypto.randomUUID(), booked: 0, ...row }, ...prev]);
  };

  const columns: DataTableColumn<EventRow>[] = [
    { key: 'title', header: 'Event', isSort: true, cellClassName: 'font-semibold', cell: (e) => e.title },
    { key: 'venue', header: 'Venue', isSort: true, cell: (e) => e.venue },
    { key: 'date', header: 'Date', isSort: true, cell: (e) => new Date(e.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) },
    { key: 'booked', header: 'Booked', isSort: true, cell: (e) => `${e.booked} / ${e.capacity}` },
    { key: 'status', header: 'Status', cell: (e) => <Badge variant={BADGE[e.status][0]}>{BADGE[e.status][1]}</Badge> },
    {
      key: 'actions', header: 'Actions', srOnlyHeader: true, align: 'right', headerClassName: 'w-28',
      cell: (e) => (
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="icon" aria-label={`Edit ${e.title}`} onClick={() => openEdit(e)}><PencilLine /></Button>
          <Button variant="destructive" size="icon" aria-label={`Delete ${e.title}`} onClick={() => setDeleting(e)}><Trash2 /></Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Events" description="Create and manage events."
        actions={<Button size="lg" onClick={openCreate}><Plus />New event</Button>} />

      <DataTable columns={columns} data={events} getRowKey={(e) => e.id} caption="Events" minWidth={720}
        searchFields={['title', 'venue']} searchPlaceholder="Search events" pageSize={5} />

      <FormDialog
        open={open} onOpenChange={setOpen}
        icon={editing ? <PencilLine /> : <CalendarPlus />}
        title={editing ? 'Edit event' : 'Create new event'}
        description={editing ? 'Update the event details.' : 'Add the details attendees will see.'}
        saveLabel={editing ? 'Save changes' : 'Create event'}
        fields={EVENT_FIELDS} values={values} errors={errors}
        onChange={(name, v) => { setValues((p) => ({ ...p, [name]: v })); setErrors((p) => ({ ...p, [name]: undefined })); }}
        onSubmit={save}
      />

      <ConfirmDialog
        open={deleting !== null} onOpenChange={(o) => { if (!o) setDeleting(null); }}
        icon={Trash2} variant="danger" title="Delete event?" confirmLabel="Delete event"
        description={deleting && <><span className="font-medium text-foreground">{deleting.title}</span> will be removed permanently.</>}
        onConfirm={() => { if (deleting) setEvents((p) => p.filter((e) => e.id !== deleting.id)); }}
      />
    </>
  );
}
