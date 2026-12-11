import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FieldWrapper, FormField } from '@/components/common/form-field';
import { FileDrop } from '@/components/common/FileDrop';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useLeaveBalances } from '@/hooks/queries/leave/useLeaveBalances';
import { useLeaveTypes } from '@/hooks/queries/leave/useLeaveConfiguration';
import { useLeavePreview, useLeaveRequestMutations } from '@/hooks/queries/leave/useLeaveRequests';
import { fieldErrors, formatDays } from '../../../shared/leave.format';
import { BREAKDOWN_OPTIONS } from '../constants/leaveStatus';
import { LEAVE_FILE_ACCEPT, LEAVE_FILE_MAX_BYTES, LEAVE_FILE_TYPES } from '../constants/leaveRequest.upload';
import type { Breakdown, LeaveRequest } from '../types/leaveRequest.types';

export type ApplyLeaveTarget = { mode: 'apply' } | { mode: 'edit'; row: LeaveRequest } | null;

interface Values { leave_type_id: string; start_date: string; end_date: string; start_breakdown: Breakdown; end_breakdown: Breakdown; description: string }
const EMPTY: Values = { leave_type_id: '', start_date: '', end_date: '', start_breakdown: 'full', end_breakdown: 'full', description: '' };

/**
 * Apply for leave and change a request (one form, two modes). Under the dates the server's own check runs live: how many days they count (weekly offs and
 * holidays skipped), how many the balance has left, and the first problem under each field, so a mistake shows before anything is sent.
 */
export function ApplyLeaveDialog({ target, onClose }: { target: ApplyLeaveTarget; onClose: () => void }) {
  const { can } = usePermission();
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [file, setFile] = useState<File | null>(null);
  const [keepSaved, setKeepSaved] = useState(true);
  const mutations = useLeaveRequestMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;
  const leaveTypes = useLeaveTypes({ is_active: 'true' }, !!target);
  const balances = useLeaveBalances({ view: 'own', page: 1, per_page: 50 }, !!target && can(P.leaveBalance.view));

  useEffect(() => {
    if (!target) return;
    setErrors({});
    setFile(null);
    setKeepSaved(true);
    setValues(target.mode === 'edit'
      ? { leave_type_id: String(target.row.leave_type.id), start_date: target.row.start_date, end_date: target.row.end_date, start_breakdown: target.row.start_breakdown, end_breakdown: target.row.end_breakdown, description: target.row.description }
      : EMPTY);
  }, [target]);

  // The live check waits for a pause in typing, and only runs for a complete, sensible range.
  const settled = useDebounce(values, 400);
  const complete = !!target && !!settled.leave_type_id && !!settled.start_date && !!settled.end_date && settled.end_date >= settled.start_date;
  const preview = useLeavePreview(complete ? {
    leave_type_id: Number(settled.leave_type_id), start_date: settled.start_date, end_date: settled.end_date, start_breakdown: settled.start_breakdown,
    end_breakdown: settled.start_date === settled.end_date ? settled.start_breakdown : settled.end_breakdown, exclude_id: editing?.id,
  } : null);

  if (!target) return null;
  const set = (patch: Partial<Values>) => { setValues((previous) => ({ ...previous, ...patch })); setErrors({}); };
  const oneDay = values.start_date !== '' && values.start_date === values.end_date;
  const selectedType = (leaveTypes.data ?? []).find((leaveType) => String(leaveType.id) === values.leave_type_id);
  const live = complete && preview.data ? preview.data : null;
  // An attachment is always needed by some types, and by others only above a number of days (what the live check counted).
  const attachmentRequired = !!selectedType && (selectedType.require_attachment || (selectedType.attachment_after_days !== null && (live?.days ?? 0) > selectedType.attachment_after_days));
  // A saved problem (from the last Save) wins over the live one; both sit under the field they belong to.
  const problem = (field: string) => errors[field] ?? (live?.errors[field]);
  const typeOptions = (leaveTypes.data ?? []).map((leaveType) => {
    const balance = balances.data?.data.find((candidate) => candidate.leave_type.id === leaveType.id);
    return { value: String(leaveType.id), label: balance ? `${leaveType.name} (${formatDays(balance.available_days)} left)` : leaveType.name };
  });
  const saved = editing && keepSaved && editing.attachment_url ? [{ id: editing.id, name: editing.attachment_name ?? 'Attachment', url: editing.attachment_url }] : [];

  const submit = () => {
    const problems: Record<string, string> = {};
    if (!values.leave_type_id) problems.leave_type_id = 'Choose a leave type';
    if (!values.start_date) problems.start_date = 'Start date is required';
    if (!values.end_date) problems.end_date = 'End date is required';
    else if (values.start_date && values.end_date < values.start_date) problems.end_date = 'End date cannot be before the start date';
    if (!values.description.trim()) problems.description = 'Description is required';
    if (selectedType && attachmentRequired && !file && saved.length === 0) problems.attachment = selectedType.require_attachment ? `${selectedType.name} needs an attachment` : `${selectedType.name} needs an attachment for more than ${formatDays(selectedType.attachment_after_days ?? 0)}`;
    // The live check already knows about the type's rules: do not send a request it has refused.
    for (const field of ['leave_type_id', 'start_date', 'end_date']) if (!problems[field] && live?.errors[field]) problems[field] = live.errors[field];
    setErrors(problems);
    if (Object.keys(problems).length) return;
    const body = {
      leave_type_id: Number(values.leave_type_id), start_date: values.start_date, end_date: values.end_date, start_breakdown: values.start_breakdown,
      end_breakdown: oneDay ? values.start_breakdown : values.end_breakdown, description: values.description.trim(), ...(editing && !keepSaved ? { remove_attachment: true } : {}),
    };
    const done = (request: LeaveRequest) => { toast.success(request.status === 'approved' ? 'Leave approved. Your balance is updated.' : editing ? 'Leave request updated.' : 'Leave request sent.'); onClose(); };
    const fail = (error: Error) => { setErrors(fieldErrors(error)); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body, file }, { onSuccess: done, onError: fail });
    else mutations.create.mutate({ body, file }, { onSuccess: done, onError: fail });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={editing ? 'Update Leave Request' : 'Apply for Leave'} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={submit}>{busy ? 'Saving…' : editing ? 'Save' : 'Apply'}</Button>
        </>
      )}>
        <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
          <FormField type="select" name="leave_type_id" id="lr-type" label="Leave Type" required placeholder="Choose leave type" className="sm:col-span-2" options={typeOptions} value={values.leave_type_id}
            error={problem('leave_type_id')} onChange={(value) => set({ leave_type_id: value })} />
          <FormField type="date" name="start_date" id="lr-start" label="Start Date" required value={values.start_date} error={problem('start_date')} onChange={(value) => set({ start_date: value, end_date: values.end_date || value })} />
          <FormField type="select" name="start_breakdown" id="lr-start-part" label={oneDay ? 'Day' : 'Start Day'} clearable={false} options={BREAKDOWN_OPTIONS} value={values.start_breakdown}
            onChange={(value) => set({ start_breakdown: value as Breakdown })} />
          <FormField type="date" name="end_date" id="lr-end" label="End Date" required min={values.start_date || undefined} value={values.end_date} error={problem('end_date')} onChange={(value) => set({ end_date: value })} />
          {!oneDay && (
            <FormField type="select" name="end_breakdown" id="lr-end-part" label="End Day" clearable={false} options={BREAKDOWN_OPTIONS} value={values.end_breakdown}
              onChange={(value) => set({ end_breakdown: value as Breakdown })} />
          )}
          {live && live.days > 0 && (
            <p className="text-sm sm:col-span-2" role="status" aria-label="Days counted">
              <span className="font-semibold text-foreground">{formatDays(live.days)}</span> counted
              {live.available_days !== null && <span className="text-text-soft"> · {formatDays(Math.max(live.available_days, 0))} left in your balance</span>}
            </p>
          )}
          <FormField type="textarea" name="description" id="lr-description" label="Description" required rows={3} maxLength={1000} className="sm:col-span-2" value={values.description}
            error={errors.description} onChange={(value) => set({ description: value })} />
          <FieldWrapper id="lr-attachment" label="Attachment" required={attachmentRequired} error={errors.attachment} className="sm:col-span-2">
            <FileDrop id="lr-attachment" files={file ? [file] : []} onChange={(picked) => { setFile(picked[0] ?? null); setErrors({}); }} saved={saved} onRemoveSaved={() => setKeepSaved(false)}
              types={LEAVE_FILE_TYPES} accept={LEAVE_FILE_ACCEPT} maxBytes={LEAVE_FILE_MAX_BYTES} maxFiles={1} invalid={!!errors.attachment} />
          </FieldWrapper>
        </div>
      </DialogContent>
    </Dialog>
  );
}
