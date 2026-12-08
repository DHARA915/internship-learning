import { useContract } from '@/hooks/queries/payroll/useContracts';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { PageLoader } from '@/components/common/PageLoader';
import { ContractForm } from './ContractForm';

interface Props {
  /** null = closed; 'new' = Create; a number = Edit that contract. */
  target: number | 'new' | null;
  onClose: () => void;
}

/** Horilla "Contract" modal used by Create and Edit on the Contracts list. */
export function ContractFormDialog({ target, onClose }: Props) {
  const id = typeof target === 'number' ? target : undefined;
  const detail = useContract(id);
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      {target !== null && (
        <DialogContent title="Contract" size="lg">
          {id && detail.isPending ? <PageLoader inline />
            : id && detail.isError ? <p className="p-6 text-center text-destructive">{(detail.error as Error).message}</p>
              : <ContractForm key={id ?? 'new'} variant="dialog" detail={detail.data} onSaved={onClose} />}
        </DialogContent>
      )}
    </Dialog>
  );
}
