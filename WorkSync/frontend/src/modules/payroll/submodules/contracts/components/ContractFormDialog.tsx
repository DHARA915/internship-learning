import { useContract } from '@/hooks/queries/payroll/useContracts';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { PageLoader } from '@/components/common/PageLoader';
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
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      {target !== null && (
        <DialogContent title="Contract" size="lg">
          {id && detail.isPending ? <PageLoader inline />
            : id && detail.isError ? <p className="p-6 text-center text-destructive">{(detail.error as Error).message}</p>
              : <ContractForm key={id ?? 'new'} variant="dialog" detail={detail.data} defaultEmployeeId={employeeId ? String(employeeId) : undefined} onSaved={onClose} />}
        </DialogContent>
      )}
    </Dialog>
  );
}
