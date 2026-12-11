import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { ControlledField } from '@/components/common/form-field';
import { rejectReasonSchema, type RejectReasonValues } from './rejectReason.schema';

/** Rejecting asks why (the employee reads the reason on the request), then "Are you sure?" before anything is sent. */
export function RejectDialog({ open, count, busy, onSubmit, onClose }: { open: boolean; count: number; busy: boolean; onSubmit: (reason: string) => void; onClose: () => void }) {
  const { control, handleSubmit, reset, getValues } = useForm<RejectReasonValues>({ resolver: zodResolver(rejectReasonSchema), defaultValues: { reason: '' } });
  const [asking, setAsking] = useState(false);
  useEffect(() => { if (open) { reset({ reason: '' }); setAsking(false); } }, [open, reset]);
  const submit = handleSubmit(() => setAsking(true));
  return (
    <>
      <Dialog open={open} onOpenChange={(current) => !current && !busy && onClose()}>
        {open && (
          <DialogContent size="sm" title={count > 1 ? `Reject ${count} Requests` : 'Reject Request'} footer={<Button disabled={busy} onClick={() => void submit()}>Reject</Button>}>
            <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
              <ControlledField control={control} name="reason" type="textarea" id="rj-reason" label="Reject Reason" required rows={3} maxLength={500} />
              <Button variant="bare" type="submit" className="hidden" />
            </form>
          </DialogContent>
        )}
      </Dialog>
      <ConfirmDialog open={open && asking} message={`Are you sure you want to reject ${count > 1 ? `these ${count} requests` : 'this request'}? The employee will see your reason.`}
        confirmLabel="Yes, Reject" busy={busy} onConfirm={() => onSubmit(getValues('reason').trim())} onOpenChange={(current) => !current && setAsking(false)} />
    </>
  );
}
