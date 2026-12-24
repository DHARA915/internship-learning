import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useEmployee, useEmployeeLookups, useEmployeeMutations, useNextBadge } from '@/hooks/queries/employee/useEmployees';
import { NoAccess } from '@/components/common/can';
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
  const { create, update, photo } = useEmployeeMutations();
  const badge = useNextBadge(mode === 'create');
  /** Create: Badge ID is pre-filled with the next EMP#### (still editable; refreshed after "Save & Add Another"). */
  const defaults = useMemo(() => {
    if (detail.data) return toFormValues(detail.data);
    const empty = emptyEmployeeForm();
    return { ...empty, personal: { ...empty.personal, badge_id: badge.data ?? '' } };
  }, [detail.data, badge.data]);

  if (mode === 'create' && badge.isPending) return <PageLoader inline />;
  if (mode === 'edit' && detail.isPending) return <PageLoader inline />;
  // Opened by its address: your own record, or that of someone at or above you in HR, is not yours to edit.
  if (mode === 'edit' && detail.data && !detail.data.can.edit) return <NoAccess />;
  if (mode === 'edit' && detail.isError) return <p className="p-10 text-center text-destructive">{(detail.error as Error).message}</p>;

  return (
    <EmployeeFormWizard
      mode={mode}
      employeeId={employeeId}
      defaultValues={defaults}
      lookups={lookups}
      currentPhoto={detail.data?.employee.photo_url ?? null}
      saving={create.isPending || update.isPending || photo.isPending}
      onCancel={() => navigate(-1)}
      onSubmit={async (values, andNew, photoChange) => {
        const saved = employeeId ? await update.mutateAsync({ id: employeeId, values }) : await create.mutateAsync(values);
        if (photoChange) {
          try { await photo.mutateAsync({ id: saved.employee.id, change: photoChange }); }
          catch (error) { toast.error(`Employee saved, but the photo was not: ${(error as Error).message}`); }
        }
        toast.success(employeeId ? 'Employee updated successfully.' : 'Employee created successfully.');
        if (!andNew) navigate(paths.employee.view(saved.employee.id), { replace: true });
      }}
    />
  );
}
