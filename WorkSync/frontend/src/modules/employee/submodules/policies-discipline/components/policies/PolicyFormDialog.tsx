import { useEffect, useRef } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { PageLoader } from '@/components/common/PageLoader';
import { ControlledField, FieldWrapper, setServerErrors } from '@/components/common/form-field';
import { RichTextEditor } from '@/components/common/rich-text';
import { FileDrop, type SavedFile } from '@/components/common/FileDrop';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { usePolicy, usePolicyMutations } from '@/hooks/queries/employee/usePolicies';
import { POLICY_FILE_ACCEPT, POLICY_FILE_MAX_BYTES, POLICY_FILE_TYPES, POLICY_MAX_FILES, POLICY_TITLE_MAX } from '../../constants/policy.constants';
import { policySchema, type PolicyValues } from '../../schemas/policy.schema';
import type { PolicyDetail } from '../../types/policy.types';
import { PolicyAudienceFields } from './PolicyAudienceFields';

const EMPTY: PolicyValues = { title: '', body: '', is_visible_to_all: true, employee_ids: [], department_ids: [], job_position_ids: [], publish: true, files: [], removed_file_ids: [] };

const fromPolicy = (policyDetail: PolicyDetail): PolicyValues => ({
  title: policyDetail.title, body: policyDetail.body, is_visible_to_all: policyDetail.is_visible_to_all, publish: policyDetail.is_published,
  employee_ids: policyDetail.audience?.employees.map((employee) => employee.id) ?? [],
  department_ids: policyDetail.audience?.departments.map((department) => department.id) ?? [],
  job_position_ids: policyDetail.audience?.job_positions.map((job_position) => job_position.id) ?? [],
  files: [], removed_file_ids: [],
});

interface Props {
  /** null = closed, 'new' = create, number = edit that policy. */
  target: 'new' | number | null;
  onClose: () => void;
}

/** Horilla "Policy Creation": Title, Body (rich text), Attachments, Publish to all with audience pickers. */
export function PolicyFormDialog({ target, onClose }: Props) {
  const editId = typeof target === 'number' ? target : null;
  const { can } = usePermission();
  const canPublish = can(PERMISSIONS.policy.publish);
  const { data: policy, isLoading } = usePolicy(editId);
  const { save } = usePolicyMutations();

  const form = useDraftForm<PolicyValues>({ resolver: zodResolver(policySchema), defaultValues: EMPTY }, { key: target === 'new' ? 'policy' : null, omit: ['files'] });
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = form;
  const removed = useWatch({ control, name: 'removed_file_ids' });

  // Fill the form once per opening (for an edit, once the policy has loaded); a background refresh never wipes typing.
  const filledFor = useRef<string | null>(null);
  useEffect(() => {
    const key = !target ? null : editId ? (policy ? `edit-${editId}` : null) : 'new';
    if (!target) filledFor.current = null;
    if (!key || filledFor.current === key) return;
    filledFor.current = key;
    reset(editId && policy ? fromPolicy(policy) : applyDraft(EMPTY));
  }, [target, editId, policy, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  // HR Executive may fix the wording of a published policy, but not who sees it.
  const audienceLocked = !!policy?.is_published && !canPublish;
  const saved: SavedFile[] = (policy?.attachments ?? []).filter((policyAttachment) => !removed.includes(policyAttachment.id)).map((policyAttachment) => ({ id: policyAttachment.id, name: policyAttachment.file_name, url: policyAttachment.file_url }));

  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      await save.mutateAsync({
        id: editId ?? undefined, files: values.files, removedFileIds: values.removed_file_ids,
        input: {
          title: values.title.trim(), body: values.body, is_visible_to_all: values.is_visible_to_all,
          employee_ids: values.employee_ids, department_ids: values.department_ids, job_position_ids: values.job_position_ids,
          ...(!editId && canPublish && { is_published: values.publish }),
        },
      });
      toast.success(editId ? 'Policy updated successfully.' : 'Policy created successfully.');
      if (!editId) clearDraft();
      if (another) reset({ ...EMPTY, files: [] }); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the policy');
    }
  })();

  const busy = save.isPending;
  const footer = (
    <>
      {!editId && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
      <Button disabled={busy || (!!editId && isLoading)} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
    </>
  );

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent size="lg" className="sm:w-[760px]" title={editId ? 'Edit Policy' : 'Policy Creation'} footer={footer}>
          {editId && isLoading ? <PageLoader inline /> : (
            <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); void submit(false); }} noValidate>
              <ControlledField control={control} name="title" type="text" label="Title" placeholder="Title" required maxLength={POLICY_TITLE_MAX} />

              <Controller control={control} name="body" render={({ field, fieldState }) => (
                <FieldWrapper id="policy-body" label="Body" required error={fieldState.error?.message}>
                  <RichTextEditor id="policy-body" aria-label="Body" value={field.value} onChange={field.onChange} invalid={!!fieldState.error} />
                </FieldWrapper>
              )} />

              <Controller control={control} name="files" render={({ field, fieldState }) => (
                <FieldWrapper id="policy-files" label="Attachments" error={fieldState.error?.message}>
                  <FileDrop id="policy-files" files={field.value} onChange={field.onChange} saved={saved} onRemoveSaved={(savedFile) => form.setValue('removed_file_ids', [...removed, savedFile.id])}
                    types={POLICY_FILE_TYPES} accept={POLICY_FILE_ACCEPT} maxBytes={POLICY_FILE_MAX_BYTES} maxFiles={POLICY_MAX_FILES} invalid={!!fieldState.error} />
                </FieldWrapper>
              )} />

              <PolicyAudienceFields form={form} locked={audienceLocked} />

              {!editId && (canPublish
                ? <ControlledField control={control} name="publish" type="switch" label="Publish now" help="Off: saved as a draft that only HR can see." />
                : <p className="text-xs text-muted-foreground">The policy is saved as a draft. HR Manager publishes it.</p>)}
            </form>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}
