import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { usePayslipMutations } from '@/hooks/queries/payroll/usePayslips';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { emptyMarkPaid, markPaidSchema, type MarkPaidValues } from '../schemas/markPaid.schema';
import type { BulkResult } from '../types/payslip.types';

interface Props {
  /** The payslips to mark paid; null keeps the dialog closed. */
  ids: number[] | null;
  onClose: () => void;
  onDone: (result: BulkResult) => void;
}

/** Marks confirmed payslips as paid on a date. A decision on existing records, so it keeps no draft. */
export function MarkPaidDialog({ ids, onClose, onDone }: Props) {
  const { control, handleSubmit, reset, setError } = useForm<MarkPaidValues>({ resolver: zodResolver(markPaidSchema), defaultValues: emptyMarkPaid() });
  const { markPaid } = usePayslipMutations();
  useEffect(() => { if (ids) reset(emptyMarkPaid()); }, [ids, reset]);
  if (!ids) return null;

  const submit = handleSubmit((values) => {
    markPaid.mutate({ ids, paidOn: values.paid_on }, {
      onSuccess: (result) => { onDone(result); onClose(); },
      onError: (error) => { setServerErrors(error, setError); toast.error(error.message); },
    });
  });
  return (
    <Dialog open onOpenChange={(open) => !open && !markPaid.isPending && onClose()}>
      <DialogContent size="sm" title="Mark As Paid" footer={(
        <>
          <Button variant="outline" disabled={markPaid.isPending} onClick={onClose}>Cancel</Button>
          <Button disabled={markPaid.isPending} onClick={() => void submit()}>{markPaid.isPending ? 'Saving…' : 'Mark As Paid'}</Button>
        </>
      )}>
        <form className="grid gap-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <p className="text-sm text-text-soft">{ids.length === 1 ? 'This payslip' : `These ${ids.length} payslips`} will be marked as paid and can no longer be changed.</p>
          <ControlledField control={control} name="paid_on" type="date" id="mp-paid-on" label="Paid On" required helperText="The day the pay was given. Not before the month ended." />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
