import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { PageLoader } from '@/components/common/PageLoader';
import { FieldWrapper, FormField } from '@/components/common/form-field';
import { RichTextEditor, isRichTextEmpty } from '@/components/common/rich-text';
import { FileDrop, type SavedFile } from '@/components/common/FileDrop';
import { ApiError } from '@/services/http/apiError';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { usePolicy, usePolicyMutations } from '@/hooks/queries/employee/usePolicies';
import { POLICY_FILE_ACCEPT, POLICY_FILE_MAX_BYTES, POLICY_FILE_TYPES, POLICY_MAX_FILES, POLICY_TITLE_MAX } from '../../constants/policy.constants';
import type { PolicyDetail } from '../../types/policy.types';
import { PolicyAudienceFields, type AudienceValue } from './PolicyAudienceFields';

interface Values extends AudienceValue { title: string; body: string; publish: boolean }
type Errors = Partial<Record<keyof Values | 'files', string>>;

const EMPTY: Values = { title: '', body: '', is_visible_to_all: true, employee_ids: [], department_ids: [], job_position_ids: [], publish: true };

const fromPolicy = (policyDetail: PolicyDetail): Values => ({
  title: policyDetail.title, body: policyDetail.body, is_visible_to_all: policyDetail.is_visible_to_all, publish: policyDetail.is_published,
  employee_ids: policyDetail.audience?.employees.map((employee) => employee.id) ?? [],
  department_ids: policyDetail.audience?.departments.map((department) => department.id) ?? [],
  job_position_ids: policyDetail.audience?.job_positions.map((job_position) => job_position.id) ?? [],
});

function validate(values: Values): Errors {
  const errors: Errors = {};
  if (!values.title.trim()) errors.title = 'Title is required';
  else if (values.title.trim().length > POLICY_TITLE_MAX) errors.title = `Use at most ${POLICY_TITLE_MAX} characters`;
  if (isRichTextEmpty(values.body)) errors.body = 'Body is required';
  if (!values.is_visible_to_all && !values.employee_ids.length && !values.department_ids.length && !values.job_position_ids.length) {
    errors.employee_ids = 'Choose at least one employee, department or job position';
  }
  return errors;
}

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

  const [values, setValues] = useState<Values>(EMPTY);
  const [files, setFiles] = useState<File[]>([]);
  const [removed, setRemoved] = useState<number[]>([]);
  const [errors, setErrors] = useState<Errors>({});

  // Fill the form once per opening (for an edit, once the policy has loaded); a background refresh never wipes typing.
  const filledFor = useRef<string | null>(null);
  useEffect(() => {
    const key = !target ? null : editId ? (policy ? `edit-${editId}` : null) : 'new';
    if (!target) filledFor.current = null;
    if (!key || filledFor.current === key) return;
    filledFor.current = key;
    setValues(editId && policy ? fromPolicy(policy) : EMPTY);
    setFiles([]);
    setRemoved([]);
    setErrors({});
  }, [target, editId, policy]);

  const set = (patch: Partial<Values>) => {
    setValues((previousValues) => ({ ...previousValues, ...patch }));
    setErrors((previousErrors) => {
      const next = { ...previousErrors };
      for (const key of Object.keys(patch) as (keyof Values)[]) delete next[key];
      if ('is_visible_to_all' in patch || 'department_ids' in patch || 'job_position_ids' in patch) delete next.employee_ids;
      return next;
    });
  };

  // HR Executive may fix the wording of a published policy, but not who sees it.
  const audienceLocked = !!policy?.is_published && !canPublish;
  const saved: SavedFile[] = (policy?.attachments ?? []).filter((policyAttachment) => !removed.includes(policyAttachment.id)).map((policyAttachment) => ({ id: policyAttachment.id, name: policyAttachment.file_name, url: policyAttachment.file_url }));

  const submit = async (another: boolean) => {
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length) return;
    try {
      await save.mutateAsync({
        id: editId ?? undefined, files, removedFileIds: removed,
        input: {
          title: values.title.trim(), body: values.body, is_visible_to_all: values.is_visible_to_all,
          employee_ids: values.employee_ids, department_ids: values.department_ids, job_position_ids: values.job_position_ids,
          ...(!editId && canPublish && { is_published: values.publish }),
        },
      });
      toast.success(editId ? 'Policy updated successfully.' : 'Policy created successfully.');
      if (another) { setValues(EMPTY); setFiles([]); setErrors({}); } else onClose();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errors).length) setErrors(err.errors as Errors);
      toast.error(err instanceof Error ? err.message : 'Could not save the policy');
    }
  };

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
              <FormField type="text" name="title" label="Title" placeholder="Title" required maxLength={POLICY_TITLE_MAX}
                value={values.title} onChange={(value) => set({ title: value })} error={errors.title} />

              <FieldWrapper id="policy-body" label="Body" required error={errors.body}>
                <RichTextEditor id="policy-body" aria-label="Body" value={values.body} onChange={(html) => set({ body: html })} invalid={!!errors.body} />
              </FieldWrapper>

              <FieldWrapper id="policy-files" label="Attachments" error={errors.files}>
                <FileDrop id="policy-files" files={files} onChange={setFiles} saved={saved} onRemoveSaved={(savedFile) => setRemoved((previousRemoved) => [...previousRemoved, savedFile.id])}
                  types={POLICY_FILE_TYPES} accept={POLICY_FILE_ACCEPT} maxBytes={POLICY_FILE_MAX_BYTES} maxFiles={POLICY_MAX_FILES} invalid={!!errors.files} />
              </FieldWrapper>

              <PolicyAudienceFields value={values} onChange={(audienceValue) => set(audienceValue)} errors={errors} locked={audienceLocked} />

              {!editId && (canPublish
                ? <FormField type="switch" name="publish" label="Publish now" help="Off: saved as a draft that only HR can see."
                    value={values.publish} onChange={(value) => set({ publish: value })} />
                : <p className="text-xs text-muted-foreground">The policy is saved as a draft. HR Manager publishes it.</p>)}
            </form>
          )}
        </DialogContent>
      )}
    </Dialog>
  );
}
