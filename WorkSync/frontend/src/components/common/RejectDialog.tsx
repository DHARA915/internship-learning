import { useEffect, useState } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';

/** Rejecting asks why (the employee reads the reason on the request), then "Are you sure?" before anything is sent. */
export function RejectDialog({ open, count, busy, onSubmit, onClose }: { open: boolean; count: number; busy: boolean; onSubmit: (reason: string) => void; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  useEffect(() => { if (open) { setReason(''); setError(''); setAsking(false); } }, [open]);
  const submit = () => (reason.trim() ? setAsking(true) : setError('Reason is required'));
  return (
    <>
      <Dialog open={open} onOpenChange={(current) => !current && !busy && onClose()}>
        {open && (
          <DialogContent size="sm" title={count > 1 ? `Reject ${count} Requests` : 'Reject Request'} footer={<Button disabled={busy} onClick={submit}>Reject</Button>}>
            <FormField type="textarea" name="reason" id="rj-reason" label="Reject Reason" required rows={3} maxLength={500} value={reason} onChange={(value) => { setReason(value); setError(''); }} error={error} />
          </DialogContent>
        )}
      </Dialog>
      <ConfirmDialog open={open && asking} message={`Are you sure you want to reject ${count > 1 ? `these ${count} requests` : 'this request'}? The employee will see your reason.`}
        confirmLabel="Yes, Reject" busy={busy} onConfirm={() => onSubmit(reason.trim())} onOpenChange={(current) => !current && setAsking(false)} />
    </>
  );
}
