import { useState } from 'react';
import { Check, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useAccountMutations, useAssignableRoles } from '@/hooks/queries/settings/useAccounts';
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
  const [value, setValue] = useState(() => account.roles.map((role) => role.id));

  const save = () => setRoles.mutate({ id: account.id, roleIds: value }, {
    onSuccess: () => { toast.success('Roles updated. They will be asked to sign in again.'); onClose(); },
    onError: (err) => toast.error(err.message),
  });

  return (
    <DialogContent title={`Roles — ${account.full_name}`} size="md" footer={
      <Button onClick={save} disabled={setRoles.isPending}>
        {setRoles.isPending ? <LoaderCircle className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Save
      </Button>
    }>
      <RolePicker roles={roles} value={value} onChange={setValue} />
    </DialogContent>
  );
}
