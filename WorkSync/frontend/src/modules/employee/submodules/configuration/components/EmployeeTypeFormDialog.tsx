import { useEffect } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useConfigurationMutations } from '@/hooks/queries/employee/useConfiguration';
import { namedSchema, type NamedValues } from '../schemas/name.schema';
import type { NamedItem } from '../types/configuration.types';

interface Props { target: 'new' | NamedItem | null; onClose: () => void }

/** Employee → Configuration → Employee Type: a single Name (Horilla "Create Employee Type"). */
export function EmployeeTypeFormDialog({ target, onClose }: Props) {
  const editing = target && target !== 'new' ? target : null;
  const { create, update } = useConfigurationMutations('employee-types');
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<NamedValues>({ resolver: zodResolver(namedSchema('Employee Type')), defaultValues: { name: '' } }, { key: target === 'new' ? 'employee-type' : null });

  useEffect(() => {
    if (target) reset(editing ? { name: editing.name } : applyDraft({ name: '' }));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const busy = create.isPending || update.isPending;
  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      const body = { name: values.name.trim() };
      if (editing) {
        await update.mutateAsync({ id: editing.id, body });
        toast.success('Employee Type updated successfully.');
      } else {
        const made = (await create.mutateAsync(body)) as { created?: number };
        toast.success(made.created && made.created > 1 ? `${made.created} employee types created successfully.` : 'Employee Type created successfully.');
      }
      if (!editing) clearDraft();
      if (another && !editing) reset({ name: '' }); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the employee type');
    }
  })();

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent title={editing ? 'Update Employee Type' : 'Create Employee Type'} footer={<>
          {!editing && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="name" type="text" id="cfg-employee-type-name" label="Employee Type" placeholder="Employee Type" required maxLength={100} autoFocus />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
