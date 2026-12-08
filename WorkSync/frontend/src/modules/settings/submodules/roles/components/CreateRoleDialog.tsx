import { useState } from 'react';
import { Check, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { ApiError } from '@/services/http/apiError';
import { useRoleMutations } from '@/hooks/queries/settings/useRoles';
import type { Role } from '../types/role.types';

interface Props { open: boolean; roles: Role[]; onClose: () => void; onCreated: (role: Role) => void }

/** New custom role, optionally built on an existing one (it inherits that role's permissions). */
export function CreateRoleDialog({ open, roles, onClose, onCreated }: Props) {
  const { create } = useRoleMutations();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [parent, setParent] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const parents = roles.filter((role) => !role.grants_all).map((role) => ({ value: String(role.id), label: role.name }));

  const close = () => { setName(''); setDescription(''); setParent(''); setErrors({}); onClose(); };
  const submit = () => {
    if (name.trim().length < 2) { setErrors({ name: 'Enter a role name' }); return; }
    create.mutate({ name: name.trim(), description: description.trim() || undefined, parent_role_id: parent ? Number(parent) : null }, {
      onSuccess: (role) => { toast.success('Role created. Now choose its permissions.'); onCreated(role); close(); },
      onError: (err) => {
        if (err instanceof ApiError && Object.keys(err.errors).length) setErrors(err.errors);
        else toast.error(err.message);
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={(currentOpen) => !currentOpen && close()}>
      <DialogContent title="Create role" size="sm" footer={
        <Button onClick={submit} disabled={create.isPending}>
          {create.isPending ? <LoaderCircle className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Create
        </Button>
      }>
        <form className="space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); submit(); }}>
          <FormField name="name" label="Role name" required value={name} maxLength={100} autoFocus error={errors.name}
            onChange={(value) => { setName(value); setErrors({}); }} />
          <FormField type="textarea" name="description" label="Description" value={description} maxLength={255} rows={2} onChange={setDescription} />
          <FormField type="select" name="parent_role_id" label="Based on" value={parent} onChange={(value) => setParent(value ?? '')} options={parents}
            placeholder="Nothing (start empty)" error={errors.parent_role_id}
            helperText="The new role gets everything the chosen role has, plus what you add." />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
