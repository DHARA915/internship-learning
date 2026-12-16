import { useEffect } from 'react';
import { useWatch } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useConfigurationMutations } from '@/hooks/queries/employee/useConfiguration';
import { ACTION_TYPES } from '../constants/configuration.config';
import { disciplinaryActionTypeSchema, type DisciplinaryActionTypeValues } from '../schemas/disciplinaryActionType.schema';
import type { DisciplinaryActionType } from '../types/configuration.types';

const EMPTY: DisciplinaryActionTypeValues = { name: '', action_type: '', block_login: false };

interface Props {
  /** List page: 'new' | a row | null. Inline create (from Disciplinary's "Create New Action"): 'new' | null. */
  target: 'new' | DisciplinaryActionType | null;
  onClose: () => void;
  /** Fires with the saved row's id after a create (the Disciplinary form's inline "Create New Action" flow). */
  onCreated?: (id: number) => void | Promise<void>;
  /** Shows "Save And Add Another" when creating (the Configuration page; not the inline create flow). */
  allowAddAnother?: boolean;
  /** Toast text on a successful create (the inline flow uses its own wording). */
  createdMessage?: string;
}

/** Employee → Configuration → Disciplinary Action Type: Title, Action Type and a Login Block shown for suspension/dismissal. */
export function DisciplinaryActionTypeFormDialog({ target, onClose, onCreated, allowAddAnother = true, createdMessage = 'Action Type created successfully.' }: Props) {
  const editing = target && target !== 'new' ? target : null;
  const { create, update } = useConfigurationMutations('disciplinary-action-types');
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<DisciplinaryActionTypeValues>({ resolver: zodResolver(disciplinaryActionTypeSchema), defaultValues: EMPTY }, { key: target === 'new' ? 'disciplinary-action-type' : null });
  const actionType = useWatch({ control, name: 'action_type' });

  useEffect(() => {
    if (target) reset(editing ? { name: editing.name, action_type: editing.action_type, block_login: editing.block_login } : applyDraft(EMPTY));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const busy = create.isPending || update.isPending;
  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      const body = { name: values.name.trim(), action_type: values.action_type, block_login: values.action_type !== 'warning' && values.block_login };
      if (editing) {
        await update.mutateAsync({ id: editing.id, body });
        toast.success('Disciplinary Action Type updated successfully.');
      } else {
        const made = (await create.mutateAsync(body)) as { id?: number; created?: number };
        toast.success(made.created && made.created > 1 ? `${made.created} action types created successfully.` : createdMessage);
        if (made.id) await onCreated?.(made.id);
      }
      if (!editing) clearDraft();
      if (another && !editing && allowAddAnother) reset(EMPTY); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the disciplinary action type');
    }
  })();

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent title={editing ? 'Update Disciplinary Action Type' : 'Create Disciplinary Action Type'} footer={<>
          {!editing && allowAddAnother && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form noValidate className="grid gap-4" onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="name" type="text" id="cfg-action-title" label="Title" placeholder="Title" required maxLength={100} autoFocus />
            <ControlledField control={control} name="action_type" type="select" id="cfg-action-type" label="Action Type" required options={ACTION_TYPES} placeholder="---------" clearable={false} />
            {actionType && actionType !== 'warning' && (
              <ControlledField control={control} name="block_login" type="switch" id="cfg-action-block" label="Login Block"
                help="Stops the employee from logging in while this action applies." />
            )}
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
