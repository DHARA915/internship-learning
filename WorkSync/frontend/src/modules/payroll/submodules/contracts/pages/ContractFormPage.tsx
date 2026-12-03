import { useNavigate, useParams, useSearchParams } from 'react-router';
import { paths } from '@/routes/paths';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useContract } from '@/hooks/queries/payroll/useContracts';
import { PageLoader } from '@/components/common/PageLoader';
import { ContractForm } from '../components/ContractForm';

/** /payroll/create-contract?employee=:id and /payroll/update-contract/:id ("Edit in contract" from the employee form). */
export default function ContractFormPage() {
  const { id } = useParams();
  const [search] = useSearchParams();
  const contractId = id ? Number(id) : undefined;
  const navigate = useNavigate();
  useDocumentTitle(contractId ? 'Update Contract' : 'Create Contract');
  const detail = useContract(contractId);

  if (contractId && detail.isPending) return <PageLoader inline />;
  if (contractId && detail.isError) return <p className="p-10 text-center text-destructive">{(detail.error as Error).message}</p>;
  return (
    <ContractForm variant="page" detail={detail.data} defaultEmployeeId={search.get('employee') ?? ''}
      onSaved={(saved, created) => { if (created) navigate(paths.payroll.updateContract(saved.id), { replace: true }); }} />
  );
}
