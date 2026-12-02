import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useEmployee, useEmployeeLookups, useEmployeeMutations } from '@/hooks/queries/employee/useEmployees';
import { PageLoader } from '@/components/common/PageLoader';
import { paths } from '@/routes/paths';
import { emptyEmployeeForm } from '../schemas/employee.schema';
import { toFormValues } from '../services/employee.service';
import { EmployeeFormWizard } from '../components/EmployeeFormWizard';

/** /employee/employee-view-new and /employee/employee-view-update/:id */
export default function EmployeeFormPage() {
  const { id } = useParams();
  const employeeId = id ? Number(id) : undefined;
  const mode = employeeId ? 'edit' : 'create';
  useDocumentTitle(mode === 'create' ? 'Add Employee' : 'Edit Employee');
  const navigate = useNavigate();
  const { data: lookups } = useEmployeeLookups();
  const detail = useEmployee(employeeId);
  const { create, update } = useEmployeeMutations();
  const defaults = useMemo(() => (detail.data ? toFormValues(detail.data) : emptyEmployeeForm()), [detail.data]);

  if (mode === 'edit' && detail.isPending) return <PageLoader inline />;
  if (mode === 'edit' && detail.isError) return <p className="p-10 text-center text-destructive">{(detail.error as Error).message}</p>;

  return (
    <EmployeeFormWizard
      mode={mode}
      employeeId={employeeId}
      defaultValues={defaults}
      lookups={lookups}
      saving={create.isPending || update.isPending}
      onCancel={() => navigate(-1)}
      onSubmit={async (values, andNew) => {
        const saved = employeeId ? await update.mutateAsync({ id: employeeId, values }) : await create.mutateAsync(values);
        toast.success(employeeId ? 'Employee updated successfully.' : 'Employee created successfully.');
        if (!andNew) navigate(paths.employee.view(saved.employee.id), { replace: true });
      }}
    />
  );
}
