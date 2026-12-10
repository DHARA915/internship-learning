import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { useLeaveTypeMutations } from '@/hooks/queries/leave/useLeaveConfiguration';
import { CARRYFORWARD_OPTIONS, MONTH_OPTIONS, PAYMENT_OPTIONS, RESET_DAY_OPTIONS, RESET_OPTIONS } from '../constants/leaveType.options';
import { fieldErrors } from '../../../shared/leave.format';
import type { LeaveType, LeaveTypeBody } from '../types/leaveType.types';

export type LeaveTypeFormTarget = { mode: 'create' } | { mode: 'edit'; row: LeaveType } | null;

/** The form keeps numbers as typed text; they become numbers (or null when empty) on save. */
interface Values {
  name: string; payment: string; total_days: string; max_days_per_request: string; require_approval: boolean; require_attachment: boolean;
  exclude_company_leaves: boolean; exclude_holidays: boolean; reset_period: string; reset_month: string; reset_day: string; carryforward: string;
  carryforward_max: string; carryforward_expire_months: string; description: string; is_active: boolean;
}
const EMPTY: Values = {
  name: '', payment: 'paid', total_days: '', max_days_per_request: '', require_approval: true, require_attachment: false, exclude_company_leaves: true, exclude_holidays: true,
  reset_period: 'yearly', reset_month: '1', reset_day: '1', carryforward: 'none', carryforward_max: '', carryforward_expire_months: '', description: '', is_active: true,
};

const text = (value: number | null) => (value === null ? '' : String(value));
const toValues = (row: LeaveType): Values => ({
  name: row.name, payment: row.payment, total_days: text(row.total_days), max_days_per_request: text(row.max_days_per_request), require_approval: row.require_approval,
  require_attachment: row.require_attachment, exclude_company_leaves: row.exclude_company_leaves, exclude_holidays: row.exclude_holidays, reset_period: row.reset_period,
  reset_month: text(row.reset_month) || '1', reset_day: text(row.reset_day) || '1', carryforward: row.carryforward, carryforward_max: text(row.carryforward_max),
  carryforward_expire_months: text(row.carryforward_expire_months), description: row.description ?? '', is_active: row.is_active,
});
const numberOrNull = (value: string) => (value.trim() === '' ? null : Number(value));

/** Checks the form the way the server does, so a mistake is shown under its field before anything is sent. */
function validate(values: Values): Record<string, string> {
  const problems: Record<string, string> = {};
  if (!values.name.trim()) problems.name = 'Name is required';
  const half = (value: string) => value.trim() === '' || (Number(value) >= 0 && Number(value) <= 366 && Number.isInteger(Number(value) * 2));
  if (!half(values.total_days)) problems.total_days = 'Use whole or half days from 0 to 366';
  if (!half(values.max_days_per_request) || Number(values.max_days_per_request) === 0 && values.max_days_per_request.trim() !== '') problems.max_days_per_request = 'Leave it empty for no limit, or enter whole or half days';
  if (values.carryforward !== 'none' && (values.carryforward_max.trim() === '' || !half(values.carryforward_max))) problems.carryforward_max = 'Enter how many days can carry forward';
  if (values.carryforward === 'carry_expire') {
    const months = Number(values.carryforward_expire_months);
    if (!Number.isInteger(months) || months < 1 || months > 36) problems.carryforward_expire_months = 'Enter 1 to 36 months';
  }
  return problems;
}

/** Create and edit a leave type (one form, two modes). The server checks every rule again, and a duplicate name is shown under the name. */
export function LeaveTypeFormDialog({ target, onClose }: { target: LeaveTypeFormTarget; onClose: () => void }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const mutations = useLeaveTypeMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;

  useEffect(() => {
    if (!target) return;
    setErrors({});
    setValues(target.mode === 'edit' ? toValues(target.row) : EMPTY);
  }, [target]);

  if (!target) return null;
  const set = (patch: Partial<Values>) => setValues((previous) => ({ ...previous, ...patch }));

  const submit = () => {
    const problems = validate(values);
    setErrors(problems);
    if (Object.keys(problems).length) return;
    const body: LeaveTypeBody = {
      name: values.name.trim(), payment: values.payment as LeaveTypeBody['payment'], total_days: numberOrNull(values.total_days) ?? 0, max_days_per_request: numberOrNull(values.max_days_per_request),
      require_approval: values.require_approval, require_attachment: values.require_attachment, exclude_company_leaves: values.exclude_company_leaves, exclude_holidays: values.exclude_holidays,
      reset_period: values.reset_period as LeaveTypeBody['reset_period'], reset_month: values.reset_period === 'yearly' ? Number(values.reset_month) : null,
      reset_day: values.reset_period === 'none' ? null : Number(values.reset_day), carryforward: values.carryforward as LeaveTypeBody['carryforward'],
      carryforward_max: values.carryforward === 'none' ? null : numberOrNull(values.carryforward_max),
      carryforward_expire_months: values.carryforward === 'carry_expire' ? numberOrNull(values.carryforward_expire_months) : null,
      description: values.description.trim() || null, is_active: values.is_active,
    };
    const done = (message: string) => () => { toast.success(message); onClose(); };
    const fail = (error: Error) => { setErrors(fieldErrors(error)); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: done('Leave type updated.'), onError: fail });
    else mutations.create.mutate(body, { onSuccess: done('Leave type created.'), onError: fail });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="lg" title={editing ? 'Update Leave Type' : 'Create Leave Type'} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={submit}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      )}>
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <FormField type="text" name="name" id="lt-name" label="Leave Type" required maxLength={100} value={values.name} error={errors.name} onChange={(value) => set({ name: value })} />
          <FormField type="select" name="payment" id="lt-payment" label="Payment" required clearable={false} options={PAYMENT_OPTIONS} value={values.payment} error={errors.payment} onChange={(value) => set({ payment: value })} />
          <FormField type="number" name="total_days" id="lt-total" label="Days per Year" min={0} max={366} step={0.5} value={values.total_days} error={errors.total_days}
            helperText="0 means no yearly limit." onChange={(value) => set({ total_days: value })} />
          <FormField type="number" name="max_days_per_request" id="lt-max" label="Longest Request (days)" min={0.5} max={366} step={0.5} value={values.max_days_per_request} error={errors.max_days_per_request}
            helperText="Leave empty for no limit." onChange={(value) => set({ max_days_per_request: value })} />
          <FormField type="select" name="reset_period" id="lt-reset" label="Balance Resets" required clearable={false} options={RESET_OPTIONS} value={values.reset_period} error={errors.reset_period}
            onChange={(value) => set({ reset_period: value })} />
          {values.reset_period !== 'none' && (
            <div className="grid grid-cols-2 gap-3">
              {values.reset_period === 'yearly' && (
                <FormField type="select" name="reset_month" id="lt-month" label="Month" clearable={false} options={MONTH_OPTIONS} value={values.reset_month} error={errors.reset_month} onChange={(value) => set({ reset_month: value })} />
              )}
              <FormField type="select" name="reset_day" id="lt-day" label="Day" clearable={false} options={RESET_DAY_OPTIONS} value={values.reset_day} error={errors.reset_day}
                className={values.reset_period === 'monthly' ? 'col-span-2' : undefined} onChange={(value) => set({ reset_day: value })} />
            </div>
          )}
          <FormField type="select" name="carryforward" id="lt-carry" label="Carry Forward" required clearable={false} options={CARRYFORWARD_OPTIONS} value={values.carryforward} error={errors.carryforward}
            onChange={(value) => set({ carryforward: value })} />
          {values.carryforward !== 'none' && (
            <FormField type="number" name="carryforward_max" id="lt-carry-max" label="Carry Forward up to (days)" required min={0} max={366} step={0.5} value={values.carryforward_max} error={errors.carryforward_max}
              onChange={(value) => set({ carryforward_max: value })} />
          )}
          {values.carryforward === 'carry_expire' && (
            <FormField type="number" name="carryforward_expire_months" id="lt-carry-expire" label="Carried days expire after (months)" required min={1} max={36} value={values.carryforward_expire_months}
              error={errors.carryforward_expire_months} onChange={(value) => set({ carryforward_expire_months: value })} />
          )}
          <FormField type="switch" name="require_approval" id="lt-approval" label="Needs approval" value={values.require_approval} onChange={(value) => set({ require_approval: value })} />
          <FormField type="switch" name="require_attachment" id="lt-attachment" label="Needs an attachment" value={values.require_attachment} onChange={(value) => set({ require_attachment: value })} />
          <FormField type="switch" name="exclude_company_leaves" id="lt-weekly" label="Skip weekly offs when counting days" value={values.exclude_company_leaves} onChange={(value) => set({ exclude_company_leaves: value })} />
          <FormField type="switch" name="exclude_holidays" id="lt-holidays" label="Skip holidays when counting days" value={values.exclude_holidays} onChange={(value) => set({ exclude_holidays: value })} />
          <FormField type="switch" name="is_active" id="lt-active" label="Active" helperText="An archived type stays in the list but cannot be chosen for new leave." value={values.is_active} onChange={(value) => set({ is_active: value })} />
          <FormField type="textarea" name="description" id="lt-description" label="Description" rows={3} maxLength={500} className="sm:col-span-2" value={values.description} error={errors.description}
            onChange={(value) => set({ description: value })} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
