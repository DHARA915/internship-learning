import { useWatch, type FieldPath, type UseFormReturn } from 'react-hook-form';
import type { ReactNode } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField } from '@/components/common/form-field';
import type { RequestFormValues } from '../schemas/request.schema';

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
    <Dialog open={open} onOpenChange={(currentOpen) => !currentOpen && !busy && onClose()}>
      {open && (
        <DialogContent size="md" title={title} footer={footer}>
          <form className="grid gap-x-6 gap-y-4 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); onSubmit(false); }}>{children}<Button variant="bare" type="submit" className="hidden" /></form>
        </DialogContent>
      )}
    </Dialog>
  );
}

interface FieldProps<Values extends RequestFormValues> {
  /** Field id prefix, e.g. "sr" → "sr-date". */
  idPrefix: string;
  form: UseFormReturn<Values>;
  /** Fields between Requested Date and Requested Till (e.g. Reallocate Employee). */
  afterDate?: ReactNode;
  /** Show the Permanent Request switch (default true). */
  permanent?: boolean;
}

/** The fields every request has: Requested Date, Requested Till (temporary only), Description and Permanent Request. */
export function RequestPeriodFields<Values extends RequestFormValues>({ idPrefix: id, form, afterDate, permanent = true }: FieldProps<Values>) {
  const { control } = form;
  const field = (name: keyof RequestFormValues) => name as FieldPath<Values>;
  const isPermanent = useWatch({ control, name: field('is_permanent') }) as boolean;
  return (
    <>
      <ControlledField control={control} name={field('requested_date')} type="date" id={`${id}-date`} label="Requested Date" required />
      {afterDate}
      {!isPermanent && <ControlledField control={control} name={field('requested_till')} type="date" id={`${id}-till`} label="Requested Till" required />}
      <div className="sm:col-span-2">
        <ControlledField control={control} name={field('description')} type="textarea" id={`${id}-description`} label="Description" required rows={3} maxLength={255} placeholder="Description" />
      </div>
      {permanent && (
        <ControlledField control={control} name={field('is_permanent')} type="switch" id={`${id}-permanent`} label="Permanent Request"
          onValueChange={() => { if (!form.getValues(field('requested_till'))) form.setValue(field('requested_till'), form.getValues(field('requested_date')), { shouldValidate: true }); }} />
      )}
    </>
  );
}
