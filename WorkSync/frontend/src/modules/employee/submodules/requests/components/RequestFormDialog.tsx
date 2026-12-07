import type { ReactNode } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import type { FormErrors, RequestFormValues } from '../hooks/useRequestForm';

interface Props {
  open: boolean;
  title: string;
  busy: boolean;
  /** Create only: "Save And Add Another". */
  addAnother: boolean;
  onSubmit: (another: boolean) => void;
  onClose: () => void;
  children: ReactNode;
}

/** Horilla request form window: the fields in two columns, Save (and Save And Add Another when creating). */
export function RequestFormDialog({ open, title, busy, addAnother, onSubmit, onClose, children }: Props) {
  const footer = (
    <>
      {addAnother && <Button variant="soft" disabled={busy} onClick={() => onSubmit(true)}>Save And Add Another</Button>}
      <Button disabled={busy} onClick={() => onSubmit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
    </>
  );
  return (
    <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
      {open && (
        <DialogContent size="md" title={title} footer={footer}>
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">{children}</div>
        </DialogContent>
      )}
    </Dialog>
  );
}

interface FieldProps {
  /** Field id prefix, e.g. "sr" → "sr-date". */
  idPrefix: string;
  values: RequestFormValues;
  errors: FormErrors<RequestFormValues>;
  set: (patch: Partial<RequestFormValues>) => void;
  /** Fields between Requested Date and Requested Till (e.g. Reallocate Employee). */
  afterDate?: ReactNode;
  /** Show the Permanent Request switch (default true). */
  permanent?: boolean;
}

/** The fields every request has: Requested Date, Requested Till (temporary only), Description and Permanent Request. */
export function RequestPeriodFields({ idPrefix: id, values, errors, set, afterDate, permanent = true }: FieldProps) {
  return (
    <>
      <FormField type="date" name="requested_date" id={`${id}-date`} label="Requested Date" required value={values.requested_date}
        onChange={(v) => set({ requested_date: v })} error={errors.requested_date} />
      {afterDate}
      {!values.is_permanent && (
        <FormField type="date" name="requested_till" id={`${id}-till`} label="Requested Till" required value={values.requested_till}
          onChange={(v) => set({ requested_till: v })} error={errors.requested_till} />
      )}
      <div className="sm:col-span-2">
        <FormField type="textarea" name="description" id={`${id}-description`} label="Description" required rows={3} maxLength={255}
          placeholder="Description" value={values.description} onChange={(v) => set({ description: v })} error={errors.description} />
      </div>
      {permanent && (
        <FormField type="switch" name="is_permanent" id={`${id}-permanent`} label="Permanent Request" value={values.is_permanent}
          onChange={(v) => set({ is_permanent: v, requested_till: values.requested_till || values.requested_date })} />
      )}
    </>
  );
}
