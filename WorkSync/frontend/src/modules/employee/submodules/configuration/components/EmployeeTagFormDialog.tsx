import { useEffect } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useConfigurationMutations } from '@/hooks/queries/employee/useConfiguration';
import { employeeTagSchema, type EmployeeTagValues } from '../schemas/employeeTag.schema';
import type { EmployeeTag } from '../types/configuration.types';

interface Props { target: 'new' | EmployeeTag | null; onClose: () => void }

/** Employee → Configuration → Employee Tags: Title and Color (Horilla "Create Employee Tags"). */
export function EmployeeTagFormDialog({ target, onClose }: Props) {
  const editing = target && target !== 'new' ? target : null;
  const { create, update } = useConfigurationMutations('employee-tags');
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<EmployeeTagValues>({ resolver: zodResolver(employeeTagSchema), defaultValues: { name: '', color: '#000000' } }, { key: target === 'new' ? 'employee-tag' : null });

  useEffect(() => {
    if (target) reset(editing ? { name: editing.name, color: editing.color } : applyDraft({ name: '', color: '#000000' }));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const busy = create.isPending || update.isPending;
  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      const body = { name: values.name.trim(), color: values.color.trim() };
      if (editing) {
        await update.mutateAsync({ id: editing.id, body });
        toast.success('Employee Tag updated successfully.');
      } else {
        const made = (await create.mutateAsync(body)) as { created?: number };
        toast.success(made.created && made.created > 1 ? `${made.created} employee tags created successfully.` : 'Employee Tag created successfully.');
      }
      if (!editing) clearDraft();
      if (another && !editing) reset({ name: '', color: '#000000' }); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the employee tag');
    }
  })();

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent title={editing ? 'Update Employee Tags' : 'Create Employee Tags'} footer={<>
          {!editing && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form noValidate className="grid gap-4" onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="name" type="text" id="cfg-tag-name" label="Title" placeholder="Title" required maxLength={100} autoFocus />
            <ControlledField control={control} name="color" type="color" id="cfg-tag-color" label="Color" required inputClassName="h-9 w-20 cursor-pointer p-1" />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
