import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ControlledField } from '@/components/common/form-field';
import { rejectReasonSchema, type RejectReasonValues } from '@/components/common/rejectReason.schema';
import { RequestFormDialog } from './RequestFormDialog';

/** Reject with a reason (Horilla asks why); for one document or the selected ones. */
export function DocumentRejectDialog({ title, open, busy, onSubmit, onClose }: { title: string; open: boolean; busy: boolean; onSubmit: (reason: string) => void; onClose: () => void }) {
  const { control, handleSubmit, reset } = useForm<RejectReasonValues>({ resolver: zodResolver(rejectReasonSchema), defaultValues: { reason: '' } });
  useEffect(() => { if (open) reset({ reason: '' }); }, [open, reset]);
  const submit = handleSubmit((values) => onSubmit(values.reason));
  return (
    <RequestFormDialog open={open} title={title} busy={busy} addAnother={false} onSubmit={() => void submit()} onClose={onClose}>
      <ControlledField control={control} name="reason" type="textarea" id="dr-reason" label="Reject Reason" required className="sm:col-span-2" />
    </RequestFormDialog>
  );
}
