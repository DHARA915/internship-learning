import { useEffect } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useConfigurationMutations } from '@/hooks/queries/employee/useConfiguration';
import { GRACE_TIMES } from '../constants/configuration.config';
import { shiftSchema, type ShiftValues } from '../schemas/shift.schema';
import type { Shift } from '../types/configuration.types';

interface Props {
  target: 'new' | Shift | null;
  onClose: () => void;
  /** Fires with the saved row's id after a create (the "Create New Shift" inline flow from another form). */
  onCreated?: (id: number) => void;
  /** Shows "Save And Add Another" when creating (the Configuration page; not the inline create flow). */
  allowAddAnother?: boolean;
}

/** Employee → Configuration → Shift: Name and Grace Time (Horilla "Create Employee Shift"). */
export function ShiftFormDialog({ target, onClose, onCreated, allowAddAnother = true }: Props) {
  const editing = target && target !== 'new' ? target : null;
  const { create, update } = useConfigurationMutations('shifts');
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<ShiftValues>({ resolver: zodResolver(shiftSchema), defaultValues: { name: '', grace_minutes: '' } }, { key: target === 'new' ? 'shift' : null });

  useEffect(() => {
    if (target) reset(editing ? { name: editing.name, grace_minutes: editing.grace_minutes ? String(editing.grace_minutes) : '' } : applyDraft({ name: '', grace_minutes: '' }));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const busy = create.isPending || update.isPending;
  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      const body = { name: values.name.trim(), grace_minutes: values.grace_minutes ? Number(values.grace_minutes) : null };
      if (editing) {
        await update.mutateAsync({ id: editing.id, body });
        toast.success('Shift updated successfully.');
      } else {
        const made = (await create.mutateAsync(body)) as { id?: number; created?: number };
        toast.success(made.created && made.created > 1 ? `${made.created} shifts created successfully.` : 'Shift created successfully.');
        if (made.id) onCreated?.(made.id);
      }
      if (!editing) clearDraft();
      if (another && !editing && allowAddAnother) reset({ name: '', grace_minutes: '' }); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the shift');
    }
  })();

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent title={editing ? 'Update Employee Shift' : 'Create Employee Shift'} footer={<>
          {!editing && allowAddAnother && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="name" type="text" id="cfg-shift-name" label="Employee Shift" placeholder="Employee Shift" required maxLength={100} autoFocus />
            <ControlledField control={control} name="grace_minutes" type="select" id="cfg-shift-grace" label="Grace Time" className="mt-4"
              options={GRACE_TIMES} placeholder="---Choose Grace Time---" clearable
              help="How late an employee may check in before it counts as late." />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
