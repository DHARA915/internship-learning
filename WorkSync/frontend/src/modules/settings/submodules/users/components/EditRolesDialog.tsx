import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useAccountMutations, useAssignableRoles } from '@/hooks/queries/settings/useAccounts';
import { editRolesSchema } from '../schemas/account.schema';
import type { Account } from '../types/account.types';
import { RolePicker } from './RolePicker';

/** Change the hand-assigned roles of one login. Their other sessions end so the change applies at once. */
export function EditRolesDialog({ account, onClose }: { account: Account | null; onClose: () => void }) {
  return (
    <Dialog open={!!account} onOpenChange={(open) => !open && onClose()}>
      {account && <Body key={account.id} account={account} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ account, onClose }: { account: Account; onClose: () => void }) {
  const { data: roles = [] } = useAssignableRoles();
  const { setRoles } = useAccountMutations();
  const { control, handleSubmit } = useForm({ resolver: zodResolver(editRolesSchema), defaultValues: { role_ids: account.roles.map((role) => role.id) } });

  const save = handleSubmit((values) => setRoles.mutate({ id: account.id, roleIds: values.role_ids }, {
    onSuccess: () => { toast.success('Roles updated. They will be asked to sign in again.'); onClose(); },
    onError: (err) => toast.error(err.message),
  }));

  return (
    <DialogContent title={`Roles — ${account.full_name}`} size="md" footer={
      <Button onClick={() => void save()} disabled={setRoles.isPending}>
        {setRoles.isPending ? <LoaderCircle className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Save
      </Button>
    }>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <Controller control={control} name="role_ids" render={({ field }) => <RolePicker roles={roles} value={field.value} onChange={field.onChange} />} />
      </form>
    </DialogContent>
  );
}
