import { useEffect, useRef } from 'react';
import { Controller, useWatch, type Resolver } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FieldWrapper, setServerErrors } from '@/components/common/form-field';
import { FileDrop } from '@/components/common/FileDrop';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useLeaveBalances } from '@/hooks/queries/leave/useLeaveBalances';
import { useLeaveTypes } from '@/hooks/queries/leave/useLeaveConfiguration';
import { useLeavePreview, useLeaveRequestMutations } from '@/hooks/queries/leave/useLeaveRequests';
import { formatDays } from '../../../shared/leave.format';
import { BREAKDOWN_OPTIONS } from '../constants/leaveStatus';
import { LEAVE_FILE_ACCEPT, LEAVE_FILE_MAX_BYTES, LEAVE_FILE_TYPES } from '../constants/leaveRequest.upload';
import { applyLeaveSchema, type ApplyLeaveRules, type ApplyLeaveValues } from '../schemas/applyLeave.schema';
import type { LeaveRequest } from '../types/leaveRequest.types';

export type ApplyLeaveTarget = { mode: 'apply' } | { mode: 'edit'; row: LeaveRequest } | null;

const EMPTY: ApplyLeaveValues = { leave_type_id: '', start_date: '', end_date: '', start_breakdown: 'full', end_breakdown: 'full', description: '', attachment: [], keep_saved_attachment: true };

/**
 * Apply for leave and change a request (one form, two modes). Under the dates the server's own check runs live: how many days they count (weekly offs and
 * holidays skipped), how many the balance has left, and the first problem under each field, so a mistake shows before anything is sent.
 */
export function ApplyLeaveDialog({ target, onClose }: { target: ApplyLeaveTarget; onClose: () => void }) {
  const { can } = usePermission();
  const mutations = useLeaveRequestMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;
  const leaveTypes = useLeaveTypes({ is_active: 'true' }, !!target);
  const balances = useLeaveBalances({ view: 'own', page: 1, per_page: 50 }, !!target && can(P.leaveBalance.view));

  // The attachment and live-check rules depend on what is filled in, so the resolver reads the latest ones when the form is validated.
  const rules = useRef<ApplyLeaveRules>({ attachmentMessage: null, hasSavedAttachment: false });
  const resolver: Resolver<ApplyLeaveValues> = (formValues, context, options) => zodResolver(applyLeaveSchema(rules.current))(formValues, context, options);
  const { control, handleSubmit, reset, setError, setValue, getValues, applyDraft, clearDraft } = useDraftForm<ApplyLeaveValues>({ defaultValues: EMPTY, resolver }, { key: target?.mode === 'apply' ? 'apply-leave' : null, omit: ['attachment'] });
  const values = useWatch({ control });

  useEffect(() => {
    if (!target) return;
    rules.current = { attachmentMessage: null, hasSavedAttachment: target.mode === 'edit' && !!target.row.attachment_url };
    reset(target.mode === 'edit'
      ? { leave_type_id: String(target.row.leave_type.id), start_date: target.row.start_date, end_date: target.row.end_date, start_breakdown: target.row.start_breakdown, end_breakdown: target.row.end_breakdown, description: target.row.description, attachment: [], keep_saved_attachment: true }
      : applyDraft(EMPTY));
  }, [target, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  // The live check waits for a pause in typing, and only runs for a complete, sensible range.
  const settled = useDebounce(values, 400);
  const complete = !!target && !!settled.leave_type_id && !!settled.start_date && !!settled.end_date && settled.end_date >= settled.start_date;
  const preview = useLeavePreview(complete ? {
    leave_type_id: Number(settled.leave_type_id), start_date: settled.start_date ?? '', end_date: settled.end_date ?? '', start_breakdown: settled.start_breakdown ?? 'full',
    end_breakdown: (settled.start_date === settled.end_date ? settled.start_breakdown : settled.end_breakdown) ?? 'full', exclude_id: editing?.id,
  } : null);

  const oneDay = !!values.start_date && values.start_date === values.end_date;
  const selectedType = (leaveTypes.data ?? []).find((leaveType) => String(leaveType.id) === values.leave_type_id);
  // The live answer counts only while it is for what is on the screen now (not for the previous dialog or a date just changed).
  const inSync = settled.leave_type_id === values.leave_type_id && settled.start_date === values.start_date && settled.end_date === values.end_date && settled.start_breakdown === values.start_breakdown && settled.end_breakdown === values.end_breakdown;
  const live = complete && inSync && preview.data ? preview.data : null;
  const keepSaved = values.keep_saved_attachment ?? true;
  // An attachment is always needed by some types, and by others only above a number of days (what the live check counted).
  const attachmentRequired = !!selectedType && (selectedType.require_attachment || (selectedType.attachment_after_days !== null && (live?.days ?? 0) > selectedType.attachment_after_days));
  const saved = editing && keepSaved && editing.attachment_url ? [{ id: editing.id, name: editing.attachment_name ?? 'Attachment', url: editing.attachment_url }] : [];
  useEffect(() => {
    rules.current = {
      attachmentMessage: selectedType && attachmentRequired ? (selectedType.require_attachment ? `${selectedType.name} needs an attachment` : `${selectedType.name} needs an attachment for more than ${formatDays(selectedType.attachment_after_days ?? 0)}`) : null,
      hasSavedAttachment: !!editing?.attachment_url,
    };
  }, [selectedType, attachmentRequired, editing, live]);

  if (!target) return null;
  const typeOptions = (leaveTypes.data ?? []).map((leaveType) => {
    const balance = balances.data?.data.find((candidate) => candidate.leave_type.id === leaveType.id);
    return { value: String(leaveType.id), label: balance ? `${leaveType.name} (${formatDays(balance.available_days)} left)` : leaveType.name };
  });

  const submit = handleSubmit((formValues) => {
    // The live check already knows about the type's rules: do not send a request it has refused.
    const refused = (['leave_type_id', 'start_date', 'end_date'] as const).filter((field) => live?.errors[field]);
    if (refused.length) { refused.forEach((field) => setError(field, { message: live?.errors[field] })); return; }
    const file = formValues.attachment[0] ?? null;
    const body = {
      leave_type_id: Number(formValues.leave_type_id), start_date: formValues.start_date, end_date: formValues.end_date, start_breakdown: formValues.start_breakdown,
      end_breakdown: formValues.start_date === formValues.end_date ? formValues.start_breakdown : formValues.end_breakdown, description: formValues.description.trim(),
      ...(editing && !formValues.keep_saved_attachment ? { remove_attachment: true } : {}),
    };
    const done = (request: LeaveRequest) => { toast.success(request.status === 'approved' ? 'Leave approved. Your balance is updated.' : editing ? 'Leave request updated.' : 'Leave request sent.'); if (!editing) clearDraft(); onClose(); };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body, file }, { onSuccess: done, onError: fail });
    else mutations.create.mutate({ body, file }, { onSuccess: done, onError: fail });
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={editing ? 'Update Leave Request' : 'Apply for Leave'} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Saving…' : editing ? 'Save' : 'Apply'}</Button>
        </>
      )}>
        <form className="grid gap-x-6 gap-y-4 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <ControlledField control={control} name="leave_type_id" fallbackError={live?.errors.leave_type_id} type="select" id="lr-type" label="Leave Type" required placeholder="Choose leave type" className="sm:col-span-2" options={typeOptions} />
          <ControlledField control={control} name="start_date" fallbackError={live?.errors.start_date} type="date" id="lr-start" label="Start Date" required
            onValueChange={(value) => { if (!getValues('end_date')) setValue('end_date', value, { shouldValidate: true }); }} />
          <ControlledField control={control} name="start_breakdown" type="select" id="lr-start-part" label={oneDay ? 'Day' : 'Start Day'} clearable={false} options={BREAKDOWN_OPTIONS} />
          <ControlledField control={control} name="end_date" fallbackError={live?.errors.end_date} type="date" id="lr-end" label="End Date" required min={values.start_date || undefined} />
          {!oneDay && <ControlledField control={control} name="end_breakdown" type="select" id="lr-end-part" label="End Day" clearable={false} options={BREAKDOWN_OPTIONS} />}
          {live && live.days > 0 && (
            <p className="text-sm sm:col-span-2" role="status" aria-label="Days counted">
              <span className="font-semibold text-foreground">{formatDays(live.days)}</span> counted
              {live.available_days !== null && <span className="text-text-soft"> · {formatDays(Math.max(live.available_days, 0))} left in your balance</span>}
            </p>
          )}
          <ControlledField control={control} name="description" type="textarea" id="lr-description" label="Description" required rows={3} maxLength={1000} className="sm:col-span-2" />
          <Controller control={control} name="attachment" render={({ field, fieldState }) => (
            <FieldWrapper id="lr-attachment" label="Attachment" required={attachmentRequired} error={fieldState.error?.message} className="sm:col-span-2">
              <FileDrop id="lr-attachment" files={field.value} onChange={(picked) => field.onChange(picked.slice(0, 1))} saved={saved} onRemoveSaved={() => setValue('keep_saved_attachment', false)}
                types={LEAVE_FILE_TYPES} accept={LEAVE_FILE_ACCEPT} maxBytes={LEAVE_FILE_MAX_BYTES} maxFiles={1} invalid={!!fieldState.error} />
            </FieldWrapper>
          )} />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
