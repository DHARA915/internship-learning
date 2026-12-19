import { useEffect } from 'react';
import { useWatch } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useLeaveTypeMutations } from '@/hooks/queries/leave/useLeaveConfiguration';
import { ATTACHMENT_OPTIONS, CARRYFORWARD_OPTIONS, GENDER_OPTIONS, MONTH_OPTIONS, PAYMENT_OPTIONS, RESET_DAY_OPTIONS, RESET_OPTIONS } from '../constants/leaveType.options';
import { leaveTypeSchema, type LeaveTypeValues } from '../schemas/leaveType.schema';
import type { LeaveType, LeaveTypeBody } from '../types/leaveType.types';

export type LeaveTypeFormTarget = { mode: 'create' } | { mode: 'edit'; row: LeaveType } | null;

/** The form keeps numbers as typed text; they become numbers (or null when empty) on save. */
const EMPTY: LeaveTypeValues = {
  name: '', payment: 'paid', total_days: '', max_days_per_request: '', require_approval: true, attachment: 'none', exclude_company_leaves: true, exclude_holidays: true,
  reset_period: 'yearly', reset_month: '1', reset_day: '1', carryforward: 'none', carryforward_max: '', carryforward_expire_months: '', description: '', is_active: true,
  max_days_per_month: '', allow_half_day: false, min_notice_days: '0', eligible_gender: 'all', min_service_months: '0', attachment_after_days: '',
};

const text = (value: number | null) => (value === null ? '' : String(value));
const toValues = (row: LeaveType): LeaveTypeValues => ({
  name: row.name, payment: row.payment, total_days: text(row.total_days), max_days_per_request: text(row.max_days_per_request), require_approval: row.require_approval,
  attachment: row.require_attachment ? 'always' : row.attachment_after_days !== null ? 'after' : 'none', exclude_company_leaves: row.exclude_company_leaves, exclude_holidays: row.exclude_holidays, reset_period: row.reset_period,
  reset_month: text(row.reset_month) || '1', reset_day: text(row.reset_day) || '1', carryforward: row.carryforward, carryforward_max: text(row.carryforward_max),
  carryforward_expire_months: text(row.carryforward_expire_months), description: row.description ?? '', is_active: row.is_active,
  max_days_per_month: text(row.max_days_per_month), allow_half_day: row.allow_half_day, min_notice_days: String(row.min_notice_days), eligible_gender: row.eligible_gender,
  min_service_months: String(row.min_service_months), attachment_after_days: text(row.attachment_after_days),
});
const numberOrNull = (value: string) => (value.trim() === '' ? null : Number(value));

/** Create and edit a leave type (one form, two modes). The server checks every rule again, and a duplicate name is shown under the name. */
export function LeaveTypeFormDialog({ target, onClose }: { target: LeaveTypeFormTarget; onClose: () => void }) {
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<LeaveTypeValues>({ resolver: zodResolver(leaveTypeSchema), defaultValues: EMPTY }, { key: target?.mode === 'create' ? 'leave-type' : null });
  const [resetPeriod, carryforward, attachment] = useWatch({ control, name: ['reset_period', 'carryforward', 'attachment'] });
  const mutations = useLeaveTypeMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;

  useEffect(() => { if (target) reset(target.mode === 'edit' ? toValues(target.row) : applyDraft(EMPTY)); }, [target, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!target) return null;

  const submit = handleSubmit((values) => {
    const body: LeaveTypeBody = {
      name: values.name.trim(), payment: values.payment as LeaveTypeBody['payment'], total_days: numberOrNull(values.total_days) ?? 0, max_days_per_request: numberOrNull(values.max_days_per_request),
      require_approval: values.require_approval, require_attachment: values.attachment === 'always', exclude_company_leaves: values.exclude_company_leaves, exclude_holidays: values.exclude_holidays,
      reset_period: values.reset_period as LeaveTypeBody['reset_period'], reset_month: values.reset_period === 'yearly' ? Number(values.reset_month) : null,
      reset_day: values.reset_period === 'none' ? null : Number(values.reset_day), carryforward: values.carryforward as LeaveTypeBody['carryforward'],
      carryforward_max: values.carryforward === 'none' ? null : numberOrNull(values.carryforward_max),
      carryforward_expire_months: values.carryforward === 'carry_expire' ? numberOrNull(values.carryforward_expire_months) : null,
      description: values.description.trim() || null, is_active: values.is_active,
      max_days_per_month: numberOrNull(values.max_days_per_month), allow_half_day: values.allow_half_day, min_notice_days: Number(values.min_notice_days),
      eligible_gender: values.eligible_gender as LeaveTypeBody['eligible_gender'], min_service_months: Number(values.min_service_months),
      attachment_after_days: values.attachment === 'after' ? numberOrNull(values.attachment_after_days) : null,
    };
    const done = (message: string) => () => { toast.success(message); if (!editing) clearDraft(); onClose(); };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: done('Leave type updated.'), onError: fail });
    else mutations.create.mutate(body, { onSuccess: done('Leave type created.'), onError: fail });
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="lg" title={editing ? 'Update Leave Type' : 'Create Leave Type'} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      )}>
        <form className="grid gap-x-6 gap-y-4 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <ControlledField control={control} type="text" name="name" id="lt-name" label="Leave Type" required maxLength={100} />
          <ControlledField control={control} type="select" name="payment" id="lt-payment" label="Payment" required clearable={false} options={PAYMENT_OPTIONS} />
          <ControlledField control={control} type="number" name="total_days" id="lt-total" label="Days per Year" min={0} max={366} step={0.5}
            helperText="0 means no yearly limit." />
          <ControlledField control={control} type="number" name="max_days_per_request" id="lt-max" label="Longest Request (days)" min={0.5} max={366} step={0.5}
            helperText="Leave empty for no limit." />
          <ControlledField control={control} type="number" name="max_days_per_month" id="lt-month-max" label="Days per Month" min={0.5} max={31} step={0.5}
            helperText="The most in one calendar month. Leave empty for no monthly limit." />
          <ControlledField control={control} type="select" name="eligible_gender" id="lt-gender" label="Open To" clearable={false} options={GENDER_OPTIONS} />
          <ControlledField control={control} type="number" name="min_service_months" id="lt-service" label="Eligible After (months of service)" min={0} max={120} step={1}
            helperText="0 means from the first day." />
          <ControlledField control={control} type="number" name="min_notice_days" id="lt-notice" label="Apply at Least (days before)" min={0} max={365} step={1}
            helperText="0 means any time." />
          <ControlledField control={control} type="select" name="reset_period" id="lt-reset" label="Balance Resets" required clearable={false} options={RESET_OPTIONS} />
          {resetPeriod !== 'none' && (
            <div className="grid grid-cols-2 gap-3">
              {resetPeriod === 'yearly' && (
                <ControlledField control={control} type="select" name="reset_month" id="lt-month" label="Month" clearable={false} options={MONTH_OPTIONS} />
              )}
              <ControlledField control={control} type="select" name="reset_day" id="lt-day" label="Day" clearable={false} options={RESET_DAY_OPTIONS}
                className={resetPeriod === 'monthly' ? 'col-span-2' : undefined} />
            </div>
          )}
          <ControlledField control={control} type="select" name="carryforward" id="lt-carry" label="Carry Forward" required clearable={false} options={CARRYFORWARD_OPTIONS} />
          {carryforward !== 'none' && (
            <ControlledField control={control} type="number" name="carryforward_max" id="lt-carry-max" label="Carry Forward up to (days)" required min={0} max={366} step={0.5} />
          )}
          {carryforward === 'carry_expire' && (
            <ControlledField control={control} type="number" name="carryforward_expire_months" id="lt-carry-expire" label="Carried days expire after (months)" required min={1} max={36} />
          )}
          <ControlledField control={control} type="switch" name="require_approval" id="lt-approval" label="Needs approval" />
          <ControlledField control={control} type="select" name="attachment" id="lt-attachment" label="Attachment" clearable={false} options={ATTACHMENT_OPTIONS}
            helperText="A medical certificate, an invitation, a birth certificate ..." />
          {attachment === 'after' && (
            <ControlledField control={control} type="number" name="attachment_after_days" id="lt-attachment-after" label="Needed when Longer Than (days)" required min={0.5} max={366} step={0.5}
              helperText="For example 2: a leave of 3 days or more needs one, 1 or 2 days does not." />
          )}
          <ControlledField control={control} type="switch" name="allow_half_day" id="lt-half" label="Allow half days" />
          <ControlledField control={control} type="switch" name="exclude_company_leaves" id="lt-weekly" label="Skip weekly offs when counting days" />
          <ControlledField control={control} type="switch" name="exclude_holidays" id="lt-holidays" label="Skip holidays when counting days" />
          <ControlledField control={control} type="switch" name="is_active" id="lt-active" label="Active" helperText="An inactive type stays in the list and keeps its history, but cannot be chosen for new leave." />
          <ControlledField control={control} type="textarea" name="description" id="lt-description" label="Description" rows={3} maxLength={500} className="sm:col-span-2" />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
