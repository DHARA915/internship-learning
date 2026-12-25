import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useExpenseClaimMutations } from '@/hooks/queries/expense/useExpenseClaims';
import { claimAmount } from '../constants/claim.columns';
import { markPaidSchema, type MarkPaidValues } from '../schemas/markPaid.schema';
import type { ExpenseClaim } from '../types/expenseClaim.types';

/** HR marks an approved claim as paid, with the payment reference. */
export function MarkPaidDialog({ claim, onClose }: { claim: ExpenseClaim | null; onClose: () => void }) {
  const mutations = useExpenseClaimMutations();
  const busy = mutations.markPaid.isPending;
  const { control, handleSubmit, reset, setError } = useForm<MarkPaidValues>({ resolver: zodResolver(markPaidSchema), defaultValues: { payment_reference: '', payment_note: '' } });
  useEffect(() => { if (claim) reset({ payment_reference: '', payment_note: '' }); }, [claim, reset]);
  if (!claim) return null;

  const submit = handleSubmit((values) => {
    mutations.markPaid.mutate({ id: claim.id, ...values }, {
      onSuccess: () => { toast.success(`Claim ${claim.claim_no} marked as paid.`); onClose(); },
      onError: (error) => { setServerErrors(error, setError); toast.error(error.message); },
    });
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={`Mark ${claim.claim_no} as Paid`} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Saving…' : 'Mark as Paid'}</Button>
        </>
      )}>
        <form className="grid gap-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <p className="text-sm text-text-soft">{claim.employee.name} · {claimAmount(claim)}</p>
          <ControlledField control={control} name="payment_reference" type="text" id="mp-reference" label="Payment Reference" required maxLength={100} />
          <ControlledField control={control} name="payment_note" type="textarea" id="mp-note" label="Payment Note" rows={2} maxLength={500} />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}