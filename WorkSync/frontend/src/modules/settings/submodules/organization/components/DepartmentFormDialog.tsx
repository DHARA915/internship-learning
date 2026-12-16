import { useEffect } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import type { Option } from '@/components/common/form-field/fields/Types';
import { useOrganizationMutations } from '@/hooks/queries/settings/useOrganization';
import { departmentSchema, type DepartmentValues } from '../schemas/department.schema';
import type { Department } from '../types/organization.types';

const EMPTY: DepartmentValues = { name: '', manager_id: '' };
const valuesOf = (department: Department): DepartmentValues => ({ name: department.name, manager_id: department.manager_id ? String(department.manager_id) : '' });

/** Settings → Organization → Departments: a department and who manages it. */
export function DepartmentFormDialog({ target, onClose, managers }: { target: 'new' | Department | null; onClose: () => void; managers: readonly Option[] }) {
  const editing = target && target !== 'new' ? target : null;
  const { create, update } = useOrganizationMutations('departments');
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<DepartmentValues>({ resolver: zodResolver(departmentSchema), defaultValues: EMPTY }, { key: target === 'new' ? 'department' : null });

  useEffect(() => {
    if (target) reset(editing ? valuesOf(editing) : applyDraft(EMPTY));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (another: boolean) => handleSubmit(async (values) => {
    const body = { name: values.name.trim(), manager_id: values.manager_id ? Number(values.manager_id) : null };
    try {
      if (editing) await update.mutateAsync({ id: editing.id, body });
      else await create.mutateAsync(body);
      toast.success(editing ? 'Department updated successfully.' : 'Department created successfully.');
      if (!editing) clearDraft();
      if (another) reset(EMPTY); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the department', { duration: 8000 });
    }
  })();
  const busy = create.isPending || update.isPending;

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent title={editing ? 'Update Department' : 'Create Department'} footer={<>
          {!editing && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form className="grid gap-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="name" type="text" label="Department" required maxLength={100} />
            <ControlledField control={control} name="manager_id" type="select" label="Manager" options={managers}
              help="The employee who heads this department (optional)." clearable />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
