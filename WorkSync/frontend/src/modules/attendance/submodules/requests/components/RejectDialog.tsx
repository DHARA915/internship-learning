import { useEffect, useState } from 'react';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';

/** Rejecting asks why (the employee reads the reason on the request). */
export function RejectDialog({ open, count, busy, onSubmit, onClose }: { open: boolean; count: number; busy: boolean; onSubmit: (reason: string) => void; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { if (open) { setReason(''); setError(''); } }, [open]);
  const submit = () => (reason.trim() ? onSubmit(reason.trim()) : setError('Reason is required'));
  return (
    <Dialog open={open} onOpenChange={(current) => !current && !busy && onClose()}>
      {open && (
        <DialogContent size="sm" title={count > 1 ? `Reject ${count} Requests` : 'Reject Request'} footer={<Button disabled={busy} onClick={submit}>{busy ? 'Saving…' : 'Reject'}</Button>}>
          <FormField type="textarea" name="reason" id="rj-reason" label="Reject Reason" required rows={3} maxLength={500} value={reason} onChange={(value) => { setReason(value); setError(''); }} error={error} />
        </DialogContent>
      )}
    </Dialog>
  );
}
