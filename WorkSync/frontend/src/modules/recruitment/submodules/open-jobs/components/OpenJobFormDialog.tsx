import { useMemo, useState } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledDigitsField, ControlledField, FieldWrapper, setServerErrors } from '@/components/common/form-field';
import { isRichTextEmpty, RichTextEditor, toRichHtml } from '@/components/common/rich-text';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useOpenJobMutations } from '@/hooks/queries/recruitment/useOpenJobs';
import { CreateLookupDialog, type LookupTarget } from '@/modules/employee';
import { EMPLOYMENT_TYPE_OPTIONS, OPEN_JOB_STATUS_OPTIONS } from '../constants/openJob.status';
import { openJobSchema, type OpenJobValues } from '../schemas/openJob.schema';
import type { OpenJob } from '../types/openJob.types';

export type OpenJobFormTarget = { mode: 'create' } | { mode: 'edit'; job: OpenJob } | null;

const EMPTY: OpenJobValues = {
  title: '', department_id: '', job_position_id: '', vacancies: '1', employment_type: '', status: 'draft',
  location: '', experience_min: '', experience_max: '', salary_min: '', salary_max: '',
  description: '', requirements: '', closing_date: '', open_now: false,
};
const valuesOf = (job: OpenJob): OpenJobValues => ({
  title: job.title, department_id: job.department_id ? String(job.department_id) : '', job_position_id: job.job_position_id ? String(job.job_position_id) : '',
  vacancies: String(job.vacancies), employment_type: job.employment_type, status: job.status, location: job.location ?? '',
  experience_min: job.experience_min !== null ? String(job.experience_min) : '', experience_max: job.experience_max !== null ? String(job.experience_max) : '',
  salary_min: job.salary_min !== null ? String(job.salary_min) : '', salary_max: job.salary_max !== null ? String(job.salary_max) : '',
  description: toRichHtml(job.description), requirements: job.requirements ?? '', closing_date: job.closing_date ?? '', open_now: false,
});

/** Create and edit an open job (a vacancy). Department and Job Position come from the employee lookups and offer "Create new" inline, like the Employee form. */
export function OpenJobFormDialog({ target, canPublish = false, onClose }: { target: OpenJobFormTarget; canPublish?: boolean; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      {target && <Body key={target.mode === 'edit' ? target.job.id : 'create'} target={target} canPublish={canPublish} onClose={onClose} />}
    </Dialog>
  );
}

const today = () => new Date().toISOString().slice(0, 10);

function Body({ target, canPublish, onClose }: { target: NonNullable<OpenJobFormTarget>; canPublish: boolean; onClose: () => void }) {
  const editing = target.mode === 'edit' ? target.job : null;
  const resolver = useMemo(() => zodResolver(openJobSchema(editing?.closing_date ?? null)), [editing]);
  const { control, handleSubmit, setError, setValue, clearDraft } = useDraftForm<OpenJobValues>({ resolver, defaultValues: editing ? valuesOf(editing) : EMPTY }, { key: editing ? null : 'open-job' });
  const mutations = useOpenJobMutations();
  const busy = mutations.create.isPending || mutations.update.isPending || mutations.setPublished.isPending;
  const lookups = useEmployeeLookups();
  const [creating, setCreating] = useState<{ target: LookupTarget; text: string } | null>(null);

  const departmentId = useWatch({ control, name: 'department_id' });
  const openNow = useWatch({ control, name: 'open_now' });
  const departments = (lookups.data?.departments ?? []).map((department) => ({ value: String(department.id), label: department.name }));
  const jobPositions = (lookups.data?.jobPositions ?? [])
    .filter((position) => !departmentId || String(position.department_id) === departmentId)
    .map((position) => ({ value: String(position.id), label: position.name }));

  const submit = handleSubmit((values) => {
    const body = {
      title: values.title.trim(), department_id: values.department_id ? Number(values.department_id) : null, job_position_id: values.job_position_id ? Number(values.job_position_id) : null,
      vacancies: Number(values.vacancies), employment_type: values.employment_type as OpenJob['employment_type'], status: (values.open_now ? 'open' : values.status) as OpenJob['status'],
      location: values.location.trim() || null, experience_min: values.experience_min ? Number(values.experience_min) : null, experience_max: values.experience_max ? Number(values.experience_max) : null,
      salary_min: values.salary_min ? Number(values.salary_min) : null, salary_max: values.salary_max ? Number(values.salary_max) : null,
      description: isRichTextEmpty(values.description) ? null : values.description, requirements: values.requirements.trim() || null, closing_date: values.closing_date || null,
    };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) {
      mutations.update.mutate({ id: editing.id, body }, { onSuccess: () => { toast.success(`"${body.title}" updated.`); onClose(); }, onError: fail });
    } else {
      mutations.create.mutate(body, {
        onSuccess: (created) => {
          clearDraft();
          if (!values.open_now) { toast.success(`"${created.title}" created (${created.code}).`); onClose(); return; }
          mutations.setPublished.mutate({ id: created.id, isPublished: true }, {
            onSuccess: () => { toast.success(`"${created.title}" created (${created.code}), opened and published to the careers page.`); onClose(); },
            onError: (error) => { toast.error(`"${created.title}" created (${created.code}), but publishing failed: ${error.message}`); onClose(); },
          });
        },
        onError: fail,
      });
    }
  });

  return (
    <DialogContent size="lg" title={editing ? 'Update Job' : 'Create Job'}
      footer={(<><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={() => void submit()} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></>)}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }} className="grid gap-4 sm:grid-cols-2">
        <ControlledField control={control} name="title" type="text" label="Job Title" required maxLength={150} placeholder="Backend Engineer" className="sm:col-span-2" />
        <ControlledField control={control} name="department_id" type="select" label="Department" options={departments} placeholder="Select department"
          onValueChange={() => setValue('job_position_id', '')} createLabel="Create department" onCreate={(text) => setCreating({ target: { type: 'departments', label: 'Department' }, text })} />
        <ControlledField control={control} name="job_position_id" type="select" label="Job Position" options={jobPositions} placeholder="Select job position"
          createLabel="Create job position" onCreate={(text) => setCreating({ target: { type: 'job-positions', label: 'Job Position', parent: { label: 'Department', options: departments, value: departmentId } }, text })} />
        <ControlledField control={control} name="employment_type" type="select" label="Employment Type" required options={EMPLOYMENT_TYPE_OPTIONS} placeholder="Select type" />
        <ControlledDigitsField control={control} name="vacancies" label="Vacancies" required maxLength={3} placeholder="2" />
        <ControlledField control={control} name="location" type="text" label="Location" maxLength={150} placeholder="Remote, Bengaluru ..." />
        {!editing && openNow
          ? <p className="self-end text-xs text-muted-foreground">Status: will open immediately.</p>
          : <ControlledField control={control} name="status" type="select" label="Status" required options={OPEN_JOB_STATUS_OPTIONS} />}
        <ControlledDigitsField control={control} name="experience_min" label="Experience (min, years)" required maxLength={2} placeholder="0" />
        <ControlledDigitsField control={control} name="experience_max" label="Experience (max, years)" maxLength={2} placeholder="5" />
        <ControlledDigitsField control={control} name="salary_min" label="Salary (min)" maxLength={9} placeholder="e.g. 600000" />
        <ControlledDigitsField control={control} name="salary_max" label="Salary (max)" maxLength={9} placeholder="e.g. 1200000" />
        <ControlledField control={control} name="closing_date" type="date" label="Closing Date" required min={today()} />
        <Controller control={control} name="description" render={({ field, fieldState }) => (
          <FieldWrapper id="open-job-description" label="Description" className="sm:col-span-2" error={fieldState.error?.message} helperText="Shown to applicants on the careers page.">
            <RichTextEditor id="open-job-description" aria-label="Description" value={field.value} onChange={field.onChange} onBlur={field.onBlur} invalid={!!fieldState.error} minHeight={160} />
          </FieldWrapper>
        )} />
        <ControlledField control={control} name="requirements" type="textarea" label="Requirements" rows={3} maxLength={5000} placeholder="Skills and qualifications" className="sm:col-span-2" />
        {!editing && canPublish && (
          <ControlledField control={control} name="open_now" type="switch" label="Open & Publish Now" className="sm:col-span-2"
            help="On: the job opens immediately and is published to the careers page. Off: saved with the Status above; open and publish it yourself when ready." />
        )}
        <Button variant="bare" type="submit" className="hidden" />
      </form>
      <CreateLookupDialog target={creating?.target ?? null} initialName={creating?.text} onClose={() => setCreating(null)}
        onCreated={(id) => {
          if (creating?.target.type === 'job-positions') setValue('job_position_id', id, { shouldValidate: true });
          else { setValue('department_id', id, { shouldValidate: true }); setValue('job_position_id', '', { shouldValidate: true }); }
          setCreating(null);
        }} />
    </DialogContent>
  );
}
