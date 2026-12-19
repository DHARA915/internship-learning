import { useRef, useState } from 'react';
import { useContract } from '@/hooks/queries/payroll/useContracts';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { ActionDialog } from '@/components/common/ActionDialog';
import { PageLoader } from '@/components/common/PageLoader';
import { isEnded, STATUS_STYLE } from '../constants/contract.status';
import { ContractForm } from './ContractForm';

interface Props {
  /** null = closed; 'new' = Create; a number = Edit that contract. */
  target: number | 'new' | null;
  onClose: () => void;
  /** Create from somewhere that already knows the employee (their profile): the form opens with them chosen. */
  employeeId?: number;
}

/** Horilla "Contract" modal: the one Create / Edit window, used by the Contracts list and by an employee's profile and form. */
export function ContractFormDialog({ target, onClose, employeeId }: Props) {
  const id = typeof target === 'number' ? target : undefined;
  const detail = useContract(id);
  // `useContract` keeps the previous contract's data while the next one loads (the details window needs that to step with ‹ ›). Here it would put the last
  // contract that was opened into a new Create form, or into another contract's Edit form, so only the contract asked for counts.
  const loading = id !== undefined && (detail.isPending || detail.isPlaceholderData);
  const contract = id !== undefined && !detail.isPlaceholderData ? detail.data : undefined;
  // Saving a different status is asked first, by the one ActionDialog next to this window (a window never opens another from inside itself).
  const [statusAsk, setStatusAsk] = useState<{ message: string; confirmLabel: string; danger: boolean } | null>(null);
  const answer = useRef<((confirmed: boolean) => void) | null>(null);
  const confirmStatus = (message: string, to: string) => new Promise<boolean>((resolve) => {
    answer.current = resolve;
    setStatusAsk({ message, confirmLabel: `Yes, ${STATUS_STYLE[to as keyof typeof STATUS_STYLE]?.label ?? 'Change'}`, danger: to === 'expired' || to === 'terminated' });
  });
  const settle = (confirmed: boolean) => { answer.current?.(confirmed); answer.current = null; setStatusAsk(null); };

  return (
    <>
      <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
        {target !== null && (
          <DialogContent title="Contract" size="lg">
            {loading ? <PageLoader inline />
              : id && detail.isError ? <p className="p-6 text-center text-destructive">{(detail.error as Error).message}</p>
                : contract && isEnded(contract.contract_status) ? (
                  <div className="grid gap-4 p-6 text-center">
                    <p role="status" className="text-sm text-text-strong">
                      “{contract.contract_name}” is {STATUS_STYLE[contract.contract_status].label}, so it can’t be changed any more: its payslips were made from it and stay as they are. Create a new contract instead.
                    </p>
                    <div><Button variant="outline" onClick={onClose}>Close</Button></div>
                  </div>
                )
                  : <ContractForm key={id ?? 'new'} variant="dialog" detail={contract} defaultEmployeeId={employeeId ? String(employeeId) : undefined} onSaved={onClose} confirmStatusChange={confirmStatus} />}
          </DialogContent>
        )}
      </Dialog>
      <ActionDialog open={statusAsk !== null} title="Change contract status?" tone={statusAsk?.danger ? 'danger' : undefined} confirmLabel={statusAsk?.confirmLabel ?? 'OK'}
        message={statusAsk?.message ?? ''} onConfirm={() => settle(true)} onOpenChange={(open) => !open && settle(false)} />
    </>
  );
}
