import { useEffect, useState } from 'react';
import { FormField } from '@/components/common/form-field';
import { RequestFormDialog } from './RequestFormDialog';

/** Reject with a reason (Horilla asks why); for one document or the selected ones. */
export function DocumentRejectDialog({ title, open, busy, onSubmit, onClose }: { title: string; open: boolean; busy: boolean; onSubmit: (reason: string) => void; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { if (open) { setReason(''); setError(''); } }, [open]);
  const submit = () => {
    if (!reason.trim()) return setError('Reason is required');
    onSubmit(reason.trim());
  };
  return (
    <RequestFormDialog open={open} title={title} busy={busy} addAnother={false} onSubmit={submit} onClose={onClose}>
      <FormField type="textarea" name="reason" id="dr-reason" label="Reject Reason" required className="sm:col-span-2" value={reason}
        onChange={(value) => { setReason(value); setError(''); }} error={error} />
    </RequestFormDialog>
  );
}
