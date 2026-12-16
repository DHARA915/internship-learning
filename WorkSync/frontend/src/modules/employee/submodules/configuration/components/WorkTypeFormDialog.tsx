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

interface Props {
  target: 'new' | NamedItem | null;
  onClose: () => void;
  /** Fires with the saved row's id after a create (the "Create Work Type" inline flow from another form). */
  onCreated?: (id: number) => void;
  /** Shows "Save And Add Another" when creating (the Configuration page; not the inline create flow). */
  allowAddAnother?: boolean;
}

/** Employee → Configuration → Work Type: a single Name (Horilla "Create Work Type"). */
export function WorkTypeFormDialog({ target, onClose, onCreated, allowAddAnother = true }: Props) {
  const editing = target && target !== 'new' ? target : null;
  const { create, update } = useConfigurationMutations('work-types');
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<NamedValues>({ resolver: zodResolver(namedSchema('Work Type')), defaultValues: { name: '' } }, { key: target === 'new' ? 'work-type' : null });

  useEffect(() => {
    if (target) reset(editing ? { name: editing.name } : applyDraft({ name: '' }));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const busy = create.isPending || update.isPending;
  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      const body = { name: values.name.trim() };
      if (editing) {
        await update.mutateAsync({ id: editing.id, body });
        toast.success('Work Type updated successfully.');
      } else {
        const made = (await create.mutateAsync(body)) as { id?: number; created?: number };
        toast.success(made.created && made.created > 1 ? `${made.created} work types created successfully.` : 'Work Type created successfully.');
        if (made.id) onCreated?.(made.id);
      }
      if (!editing) clearDraft();
      if (another && !editing && allowAddAnother) reset({ name: '' }); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the work type');
    }
  })();

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent title={editing ? 'Update Work Type' : 'Create Work Type'} footer={<>
          {!editing && allowAddAnother && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="name" type="text" id="cfg-work-type-name" label="Work Type" placeholder="Work Type" required maxLength={100} autoFocus />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
