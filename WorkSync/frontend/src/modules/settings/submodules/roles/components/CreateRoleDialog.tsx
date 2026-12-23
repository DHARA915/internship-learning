import { useEffect } from 'react';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useRoleMutations } from '@/hooks/queries/settings/useRoles';
import { createRoleSchema, type CreateRoleValues } from '../schemas/role.schema';
import type { Role } from '../types/role.types';

interface Props { open: boolean; roles: Role[]; onClose: () => void; onCreated: (role: Role) => void }

const EMPTY: CreateRoleValues = { name: '', description: '', parent_role_id: '' };

/** New custom role, optionally built on an existing one (it inherits that role's permissions). */
export function CreateRoleDialog({ open, roles, onClose, onCreated }: Props) {
  const { create } = useRoleMutations();
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<CreateRoleValues>({ resolver: zodResolver(createRoleSchema), defaultValues: EMPTY }, { key: open ? 'create-role' : null });
  // Closing the dialog keeps what was typed until the role is created.
  useEffect(() => {
    if (open) reset(applyDraft(EMPTY));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const parents = roles.filter((role) => !role.grants_all).map((role) => ({ value: String(role.id), label: role.name }));

  const close = () => onClose();
  const submit = handleSubmit((values) => {
    create.mutate({ name: values.name.trim(), description: values.description.trim() || undefined, parent_role_id: values.parent_role_id ? Number(values.parent_role_id) : null }, {
      onSuccess: (role) => { toast.success('Role created. Now choose its permissions.'); clearDraft(); reset(EMPTY); onCreated(role); close(); },
      onError: (error) => { if (!setServerErrors(error, setError)) toast.error(error.message); },
    });
  });

  return (
    <Dialog open={open} onOpenChange={(currentOpen) => !currentOpen && close()}>
      <DialogContent title="Create role" size="sm" footer={
        <Button onClick={() => void submit()} disabled={create.isPending}>
          {create.isPending ? <LoaderCircle className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Create
        </Button>
      }>
        <form className="space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <ControlledField control={control} name="name" label="Role name" required maxLength={100} autoFocus />
          <ControlledField control={control} name="description" type="textarea" label="Description" maxLength={255} rows={2} />
          <ControlledField control={control} name="parent_role_id" type="select" label="Based on" options={parents} placeholder="Nothing (start empty)"
            helperText="The new role gets everything the chosen role has. You can change any of it afterwards." />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
