import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, PencilLine } from 'lucide-react';
import { CommonDialog } from '@/components/common/CommonDialog';
import { FormField } from '@/components/form-field/FormField';
import { ApiError } from '@/api/client';
import { serverFieldErrors } from '@/lib/form-errors';
import { cn } from '@/lib/utils';
import { SEAT_CATEGORIES } from '@/features/admin/seat-maps/categories';
import type { SeatCategory, SeatMapSummary } from '@/features/admin/seat-maps/types';
import type { Venue } from '@/features/admin/venues/types';
import type { Event } from '@/features/events/types';
import { formatDuration } from '@/features/events/format';
import { useCreateEvent, useUpdateEvent } from '../hooks/useAdminEvents';
import { eventFormSchema, MAX_DURATION, MIN_DURATION, type EventFormValues } from '../event.schema';

type Errors = Record<string, string | undefined>;

const pad = (n: number) => String(n).padStart(2, '0');
const localDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

const EMPTY: EventFormValues = {
  title: '', venueId: '', seatMapId: '', date: '', time: '18:00', durationMinutes: '150', description: '', imageUrl: '', prices: {},
};

const fromEvent = (e: Event): EventFormValues => ({
  title: e.title,
  venueId: e.venue.id,
  seatMapId: e.seatMap.id,
  date: localDate(new Date(e.startsAt)),
  time: localTime(new Date(e.startsAt)),
  durationMinutes: String(e.durationMinutes),
  description: e.description ?? '',
  imageUrl: e.imageUrl ?? '',
  prices: Object.fromEntries(Object.entries(e.prices).map(([k, v]) => [k, String(v)])),
});

/** zod / API paths -> form field names ("prices.vip" stays, the API's "startsAt" is the time input). */
const fieldName = (path: string) => (path === 'startsAt' ? 'time' : path);

interface EventFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = create */
  event: Event | null;
  venues: Venue[];
  seatMaps: SeatMapSummary[];
}

export function EventFormDialog({ open, onOpenChange, event, venues, seatMaps }: EventFormDialogProps) {
  const createEvent = useCreateEvent();
  const updateEvent = useUpdateEvent();
  const [values, setValues] = useState<EventFormValues>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string>();

  // reset only when the dialog opens (or switches to another event), not on every re-render of the lists
  const onlyVenueId = venues.length === 1 ? venues[0]!.id : '';
  useEffect(() => {
    if (!open) return;
    setValues(event ? fromEvent(event) : { ...EMPTY, venueId: onlyVenueId });
    setErrors({});
    setFormError(undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `event` is read only when the dialog opens
  }, [open, event?.id, onlyVenueId]);

  const hallsOfVenue = useMemo(() => seatMaps.filter((m) => m.venueId === values.venueId), [seatMaps, values.venueId]);
  const hall = seatMaps.find((m) => m.id === values.seatMapId);
  const categories = useMemo<SeatCategory[]>(
    () => (hall ? SEAT_CATEGORIES.map((c) => c.value).filter((c) => hall.categoryCounts[c] > 0) : []),
    [hall],
  );
  // the hall of a published event is fixed (its seats may already be held or booked)
  const hallLocked = !!event && event.status !== 'draft';

  const set = (name: string, value: string) => {
    setValues((v) => {
      const next = { ...v, [name]: value };
      if (name === 'venueId') {
        // keep the hall only if it belongs to the new venue; pick it when the venue has just one
        const halls = seatMaps.filter((m) => m.venueId === value);
        next.seatMapId = halls.some((m) => m.id === v.seatMapId) ? v.seatMapId : halls.length === 1 ? halls[0]!.id : '';
      }
      return next;
    });
    setErrors((e) => ({ ...e, [name]: undefined, ...(name === 'venueId' && { seatMapId: undefined }) }));
  };
  const setPrice = (c: SeatCategory, value: string) => {
    setValues((v) => ({ ...v, prices: { ...v.prices, [c]: value } }));
    setErrors((e) => ({ ...e, [`prices.${c}`]: undefined }));
  };

  const save = async () => {
    setFormError(undefined);
    // an existing event may keep a time that is already past (e.g. it is running); a new time must be in the future
    const timeChanged = !event || values.date !== fromEvent(event).date || values.time !== fromEvent(event).time;
    // a price box nobody typed in is '' (so the error says "Enter a price", not a type error)
    const prices = Object.fromEntries(categories.map((c) => [c, values.prices[c] ?? '']));
    const parsed = eventFormSchema(categories, timeChanged).safeParse({ ...values, prices });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = fieldName(issue.path.join('.'));
        next[key] ??= issue.message;
      }
      setErrors(next);
      return false;
    }

    try {
      if (event) await updateEvent.mutateAsync({ id: event.id, input: parsed.data });
      else await createEvent.mutateAsync(parsed.data);
    } catch (e) {
      const fields = serverFieldErrors(e);
      if (fields) setErrors(Object.fromEntries(Object.entries(fields).map(([k, v]) => [fieldName(k), v])));
      else setFormError(e instanceof ApiError || e instanceof Error ? e.message : 'Could not save the event');
      return false;
    }
  };

  // Past days are greyed out in the date picker. When editing, the event's own date stays selectable
  // (a running event keeps today's or yesterday's date).
  const now = new Date();
  const today = localDate(now);
  const originalDate = event ? fromEvent(event).date : undefined;
  const minDate = originalDate && originalDate < today ? originalDate : today;
  // on today's date, earlier times are marked invalid too
  const minTime = values.date === today ? localTime(now) : undefined;

  const noHalls = seatMaps.length === 0;

  return (
    <CommonDialog
      open={open}
      onOpenChange={onOpenChange}
      icon={event ? <PencilLine /> : <CalendarPlus />}
      title={event ? 'Edit event' : 'New event'}
      description={event ? 'Update the event details.' : 'It starts as a draft. Publish it when you are ready to sell tickets.'}
      saveLabel={event ? 'Save changes' : 'Create draft'}
      onSubmit={noHalls ? () => false : save}
    >
      {noHalls ? (
        <p className="text-sm text-muted-foreground">
          An event takes place in a hall. <Link to="/admin/seat-maps/new" className="font-medium text-brand hover:underline">Create a seat map</Link> first.
        </p>
      ) : (
        <div className="grid gap-x-4 gap-y-5 tablet:grid-cols-2">
          <FormField name="title" label="Title" required placeholder="e.g. Dune: Part Three" className="tablet:col-span-2"
            value={values.title} onChange={(v) => set('title', v)} error={errors.title} />

          <FormField type="select" name="venueId" label="Venue" required placeholder="Choose a venue" disabled={hallLocked}
            value={values.venueId} onChange={(v) => set('venueId', v)} error={errors.venueId}
            options={venues.map((v) => ({ label: `${v.name}, ${v.city}`, value: v.id }))} />
          <FormField type="select" name="seatMapId" label="Hall (seat map)" required disabled={hallLocked || !values.venueId}
            placeholder={values.venueId && hallsOfVenue.length === 0 ? 'This venue has no seat maps' : 'Choose a hall'}
            helperText={hallLocked ? 'Fixed once the event is published' : undefined}
            value={values.seatMapId} onChange={(v) => set('seatMapId', v)} error={errors.seatMapId}
            options={hallsOfVenue.map((m) => ({ label: `${m.name} · ${m.seatCount} seats`, value: m.id }))} />

          <FormField type="date" name="date" label="Date" required min={minDate} value={values.date} onChange={(v) => set('date', v)} error={errors.date} />
          <FormField type="time" name="time" label="Start time" required min={minTime} value={values.time} onChange={(v) => set('time', v)} error={errors.time} />
          <FormField type="number" name="durationMinutes" label="Duration (minutes)" required min={MIN_DURATION} max={MAX_DURATION}
            helperText={/^\d+$/.test(values.durationMinutes) ? formatDuration(Number(values.durationMinutes)) : undefined}
            value={values.durationMinutes} onChange={(v) => set('durationMinutes', v)} error={errors.durationMinutes} />
          <FormField type="url" name="imageUrl" label="Image URL" placeholder="https://..." helperText="Optional poster or banner"
            value={values.imageUrl} onChange={(v) => set('imageUrl', v)} error={errors.imageUrl} />
          <FormField type="textarea" name="description" label="Description" placeholder="What should people know?" maxLength={2000} className="tablet:col-span-2"
            value={values.description} onChange={(v) => set('description', v)} error={errors.description} />

          {/* one price per seat category used in the hall */}
          <fieldset className="flex flex-col gap-3 tablet:col-span-2">
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Ticket prices (₹)</legend>
            {categories.length === 0 ? (
              <p className="text-sm text-muted-foreground">Choose a hall to set prices for its seat types.</p>
            ) : (
              <div className="grid gap-3 tablet:grid-cols-2">
                {SEAT_CATEGORIES.filter((c) => categories.includes(c.value)).map((c) => (
                  <div key={c.value} className="flex items-start gap-3">
                    <span className={cn('mt-2.5 inline-flex h-6 shrink-0 items-center rounded-full border px-2 text-xs font-semibold', c.className)}>
                      {c.label} · {hall!.categoryCounts[c.value]}
                    </span>
                    <FormField type="number" name={`price-${c.value}`} aria-label={`${c.label} price`} min={0} step={0.01} placeholder="0"
                      value={values.prices[c.value] ?? ''} onChange={(v) => setPrice(c.value, v)} error={errors[`prices.${c.value}`]} />
                  </div>
                ))}
              </div>
            )}
          </fieldset>

          {formError && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger tablet:col-span-2">{formError}</p>}
        </div>
      )}
    </CommonDialog>
  );
}
