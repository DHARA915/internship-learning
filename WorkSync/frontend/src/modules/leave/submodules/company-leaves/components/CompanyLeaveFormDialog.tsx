import { useEffect } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useCompanyLeaveMutations } from '@/hooks/queries/leave/useLeaveConfiguration';
import { WEEKDAY_OPTIONS, WEEK_OF_MONTH_OPTIONS } from '../constants/companyLeave.options';
import { companyLeaveSchema, type CompanyLeaveValues } from '../schemas/companyLeave.schema';
import type { CompanyLeave } from '../types/companyLeave.types';

export type CompanyLeaveFormTarget = { mode: 'create' } | { mode: 'edit'; row: CompanyLeave } | null;
const EMPTY: CompanyLeaveValues = { weekday: '', week_of_month: '', company_id: '' };
const valuesOf = (target: CompanyLeaveFormTarget): CompanyLeaveValues => (target?.mode === 'edit'
  ? { weekday: String(target.row.weekday), week_of_month: target.row.week_of_month ? String(target.row.week_of_month) : '', company_id: target.row.company_id ? String(target.row.company_id) : '' }
  : EMPTY);

/** Create and edit a weekly off: a weekday, every week or only its 1st to 5th occurrence in the month. */
export function CompanyLeaveFormDialog({ target, onClose }: { target: CompanyLeaveFormTarget; onClose: () => void }) {
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<CompanyLeaveValues>({ resolver: zodResolver(companyLeaveSchema), defaultValues: EMPTY }, { key: target?.mode === 'create' ? 'weekly-off' : null });
  const mutations = useCompanyLeaveMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;
  const { data: lookups } = useEmployeeLookups();

  useEffect(() => { if (target) reset(target.mode === 'edit' ? valuesOf(target) : applyDraft(valuesOf(target))); }, [target, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!target) return null;
  const submit = handleSubmit((values) => {
    const body = { weekday: Number(values.weekday), week_of_month: values.week_of_month ? Number(values.week_of_month) : null, company_id: values.company_id ? Number(values.company_id) : null };
    const done = (message: string) => () => { toast.success(message); if (!editing) clearDraft(); onClose(); };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: done('Weekly off updated.'), onError: fail });
    else mutations.create.mutate(body, { onSuccess: done('Weekly off created.'), onError: fail });
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="sm" title={editing ? 'Update Weekly Off' : 'Create Weekly Off'} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      )}>
        <form className="grid gap-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <ControlledField control={control} name="weekday" type="select" id="cl-weekday" label="Day" required clearable={false} options={WEEKDAY_OPTIONS} />
          <ControlledField control={control} name="week_of_month" type="select" id="cl-week" label="Week of the Month" clearable={false} options={WEEK_OF_MONTH_OPTIONS}
            helperText="Every week, or only the 1st, 2nd ... occurrence of that day in the month." />
          <ControlledField control={control} name="company_id" type="select" id="cl-company" label="Company" placeholder="All companies" options={(lookups?.companies ?? []).map((company) => ({ label: company.name, value: String(company.id) }))} />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
