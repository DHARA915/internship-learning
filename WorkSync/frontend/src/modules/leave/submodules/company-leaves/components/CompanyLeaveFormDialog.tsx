import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useCompanyLeaveMutations } from '@/hooks/queries/leave/useLeaveConfiguration';
import { WEEKDAY_OPTIONS, WEEK_OF_MONTH_OPTIONS } from '../constants/companyLeave.options';
import { fieldErrors } from '../../../shared/leave.format';
import type { CompanyLeave } from '../types/companyLeave.types';

export type CompanyLeaveFormTarget = { mode: 'create' } | { mode: 'edit'; row: CompanyLeave } | null;
interface Values { weekday: string; week_of_month: string; company_id: string }
const EMPTY: Values = { weekday: '', week_of_month: '', company_id: '' };

/** Create and edit a weekly off: a weekday, every week or only its 1st to 5th occurrence in the month. */
export function CompanyLeaveFormDialog({ target, onClose }: { target: CompanyLeaveFormTarget; onClose: () => void }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutations = useCompanyLeaveMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;
  const { data: lookups } = useEmployeeLookups();

  useEffect(() => {
    if (!target) return;
    setErrors({});
    setValues(target.mode === 'edit' ? { weekday: String(target.row.weekday), week_of_month: target.row.week_of_month ? String(target.row.week_of_month) : '', company_id: target.row.company_id ? String(target.row.company_id) : '' } : EMPTY);
  }, [target]);

  if (!target) return null;
  const submit = () => {
    if (!values.weekday) { setErrors({ weekday: 'Choose a day' }); return; }
    setErrors({});
    const body = { weekday: Number(values.weekday), week_of_month: values.week_of_month ? Number(values.week_of_month) : null, company_id: values.company_id ? Number(values.company_id) : null };
    const done = (message: string) => () => { toast.success(message); onClose(); };
    const fail = (error: Error) => { setErrors(fieldErrors(error)); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: done('Weekly off updated.'), onError: fail });
    else mutations.create.mutate(body, { onSuccess: done('Weekly off created.'), onError: fail });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="sm" title={editing ? 'Update Weekly Off' : 'Create Weekly Off'} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={submit}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      )}>
        <div className="grid gap-4">
          <FormField type="select" name="weekday" id="cl-weekday" label="Day" required clearable={false} options={WEEKDAY_OPTIONS} value={values.weekday} error={errors.weekday} onChange={(value) => setValues((previous) => ({ ...previous, weekday: value }))} />
          <FormField type="select" name="week_of_month" id="cl-week" label="Week of the Month" clearable={false} options={WEEK_OF_MONTH_OPTIONS} value={values.week_of_month} error={errors.week_of_month}
            helperText="Every week, or only the 1st, 2nd ... occurrence of that day in the month." onChange={(value) => setValues((previous) => ({ ...previous, week_of_month: value }))} />
          <FormField type="select" name="company_id" id="cl-company" label="Company" placeholder="All companies" options={(lookups?.companies ?? []).map((company) => ({ label: company.name, value: String(company.id) }))}
            value={values.company_id} error={errors.company_id} onChange={(value) => setValues((previous) => ({ ...previous, company_id: value }))} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
