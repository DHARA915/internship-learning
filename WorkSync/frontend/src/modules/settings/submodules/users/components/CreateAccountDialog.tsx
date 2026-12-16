import { useEffect, useMemo } from 'react';
import { Controller } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { ApiError } from '@/services/http/apiError';
import { useAccountCandidates, useAccountMutations, useAssignableRoles } from '@/hooks/queries/settings/useAccounts';
import { createAccountSchema, type CreateAccountValues } from '../schemas/account.schema';
import type { TemporaryPassword } from '../types/account.types';
import { RolePicker } from './RolePicker';

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: (result: TemporaryPassword & { username: string; name: string }) => void;
}

const EMPTY: CreateAccountValues = { employee_id: '', username: '', role_ids: [] };

/** Settings → Users → Create login: links a login to an employee and returns a one-time temporary password. */
export function CreateAccountDialog({ open, onClose, onCreated }: Props) {
  const { data: candidates = [], isPending: loadingPeople } = useAccountCandidates('', open);
  const { data: roles = [] } = useAssignableRoles(open);
  const { create } = useAccountMutations();
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft, formState: { errors } } = useDraftForm<CreateAccountValues>({
    resolver: zodResolver(createAccountSchema), defaultValues: EMPTY,
  }, { key: open ? 'create-account' : null });
  // Closing the dialog keeps what was chosen until the login is created.
  useEffect(() => {
    if (open) reset(applyDraft(EMPTY));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const options = useMemo(() => candidates.map((candidate) => ({ value: String(candidate.id), label: candidate.badge_id ? `${candidate.name} (${candidate.badge_id})` : candidate.name })), [candidates]);

  const close = () => { create.reset(); onClose(); };
  const submit = handleSubmit((value) => create.mutate(
    { employee_id: Number(value.employee_id), username: value.username || undefined, role_ids: value.role_ids },
    {
      onSuccess: (res) => {
        toast.success('Login created successfully.');
        onCreated({ ...res, username: res.account.username, name: res.account.full_name });
        clearDraft();
        reset(EMPTY);
        close();
      },
      onError: (err) => {
        const fieldErrors = err instanceof ApiError ? Object.entries(err.errors) : [];
        fieldErrors.forEach(([key, msg]) => setError(key as keyof CreateAccountValues, { message: msg }));
        if (!fieldErrors.length) toast.error(err.message);
      },
    },
  ));

  return (
    <Dialog open={open} onOpenChange={(currentOpen) => !currentOpen && close()}>
      <DialogContent title="Create login" size="md" footer={
        <Button onClick={() => void submit()} disabled={create.isPending}>
          {create.isPending ? <LoaderCircle className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Create login
        </Button>
      }>
        <form className="space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <Controller control={control} name="employee_id" render={({ field: field }) => (
            <FormField type="select" name="employee_id" label="Employee" required options={options} value={field.value} onChange={(value) => field.onChange(value ?? '')}
              onBlur={field.onBlur} inputRef={field.ref} error={errors.employee_id?.message}
              placeholder={loadingPeople ? 'Loading…' : 'Search employee'} emptyText="Every active employee already has a login"
              helperText="Only active employees without a login are listed." />
          )} />
          <Controller control={control} name="username" render={({ field: field }) => (
            <FormField name="username" label="Username" value={field.value} onChange={(value) => field.onChange(value)} onBlur={field.onBlur} inputRef={field.ref}
              autoComplete="off" maxLength={50} error={errors.username?.message}
              helperText="Leave empty to use the work email (or badge id). People can also sign in with their work email." />
          )} />
          <Controller control={control} name="role_ids" render={({ field: field }) => (
            <RolePicker roles={roles} value={field.value} onChange={field.onChange} />
          )} />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
