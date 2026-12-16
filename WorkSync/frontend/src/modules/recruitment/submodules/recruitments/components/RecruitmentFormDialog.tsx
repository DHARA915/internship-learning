import { useEffect, useRef, useState } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FormField, setServerErrors } from '@/components/common/form-field';
import { EmployeesField } from '@/components/common/EmployeesField';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { formatDate } from '@/utils/date';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { useRecruitmentFormOptions, useRecruitmentMutations, useRecruitmentStages } from '@/hooks/queries/recruitment/useRecruitments';
import { RECRUITMENT_STATUS } from '../constants/recruitment.status';
import { draftFromStage, draftFromTemplate, stageBodiesOf } from '../constants/recruitment.stageDrafts';
import { recruitmentSchema, type RecruitmentValues } from '../schemas/recruitment.schema';
import type { Recruitment } from '../types/recruitment.types';
import { RecruitmentStagesEditor } from './RecruitmentStagesEditor';

/** The job a recruitment is opened for when the form is opened from that job (its Recruitments panel); without it the form asks which open job. */
export interface FixedJob { id: number; title: string; vacancies: number; closingDate: string | null }

export type RecruitmentFormTarget =
  | { mode: 'create'; job: FixedJob | null }
  | { mode: 'edit'; recruitment: Recruitment }
  | null;

const today = () => new Date().toISOString().slice(0, 10);
const empty = (job: FixedJob | null): RecruitmentValues => ({
  open_job_id: job ? String(job.id) : '', title: job?.title ?? '', description: '', start_date: today(), manager_ids: [], stages: [],
});
const valuesOf = (recruitment: Recruitment): RecruitmentValues => ({
  open_job_id: String(recruitment.open_job_id), title: recruitment.title, description: recruitment.description ?? '',
  start_date: recruitment.start_date ?? '', manager_ids: recruitment.manager_ids.map(String), stages: [],
});

/**
 * Opens or edits a recruitment (a hiring drive) for one Open Job, pipeline included: the stages are written here (starting from the Stage Templates) and saved together
 * with the recruitment. From the Recruitments tab the job is chosen from the open jobs that have no recruitment yet; from a job's own panel it is fixed. Its status is
 * not edited here: it follows its job (open job = open recruitment), so it is shown read-only. Choosing the Recruitment Managers takes `recruitment.recruitment.manage`
 * (HR Manager and Admin); everyone else sees them read-only.
 */
export function RecruitmentFormDialog({ target, onClose }: { target: RecruitmentFormTarget; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      {target && <Body key={target.mode === 'edit' ? target.recruitment.id : `create-${target.job?.id ?? 'any'}`} target={target} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ target, onClose }: { target: NonNullable<RecruitmentFormTarget>; onClose: () => void }) {
  const editing = target.mode === 'edit' ? target.recruitment : null;
  const fixedJob = target.mode === 'create' ? target.job : null;
  const options = useRecruitmentFormOptions(!editing);
  const savedStages = useRecruitmentStages(editing?.id ?? null);

  // The schema reads the closing date of whichever job is chosen at the moment of saving.
  const closingRef = useRef<string | null>(editing ? editing.open_job_closing_date : (fixedJob?.closingDate ?? null));
  const { control, handleSubmit, setError, setValue, getValues, clearDraft, rebase } = useDraftForm<RecruitmentValues>({
    defaultValues: editing ? valuesOf(editing) : empty(fixedJob),
    resolver: (values, context, resolverOptions) => zodResolver(recruitmentSchema(editing?.start_date ?? null, closingRef.current, !editing && !fixedJob))(values, context, resolverOptions),
  }, { key: editing ? null : `recruitment:${fixedJob?.id ?? 'any'}` });
  const chosenJobId = useWatch({ control, name: 'open_job_id' });
  const chosenJob = options.data?.jobs.find((job) => String(job.id) === chosenJobId);
  const vacancies = editing ? editing.open_job_vacancies : fixedJob ? fixedJob.vacancies : chosenJob?.vacancies;
  const closingDate = editing ? editing.open_job_closing_date : fixedJob ? fixedJob.closingDate : (chosenJob?.closing_date ?? null);
  useEffect(() => { closingRef.current = closingDate; }, [closingDate]);

  // The pipeline starts from the Stage Templates (new) or the recruitment's saved stages (edit); filled once, when they arrive.
  const [stagesReady, setStagesReady] = useState(false);
  useEffect(() => {
    if (stagesReady) return;
    if (editing && savedStages.data) { setValue('stages', savedStages.data.map(draftFromStage)); setStagesReady(true); }
    if (!editing && options.data) {
      // A draft that already holds stages keeps them; otherwise the pipeline starts from the Stage Templates (which are not something the person typed).
      if (getValues('stages').length === 0) { const templates = options.data.stage_templates.map(draftFromTemplate); setValue('stages', templates); rebase({ stages: templates }); }
      setStagesReady(true);
    }
  }, [stagesReady, editing, savedStages.data, options.data, setValue, getValues, rebase]);
  // A job chosen in a draft may have been given a recruitment (or unpublished) since: it is no longer offered, so the choice is cleared.
  useEffect(() => {
    if (!editing && !fixedJob && options.data && chosenJobId && !options.data.jobs.some((job) => String(job.id) === chosenJobId)) setValue('open_job_id', '');
  }, [editing, fixedJob, options.data, chosenJobId, setValue]);
  const stagesLoading = !stagesReady;

  const mutations = useRecruitmentMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const employees = usePickerEmployees(PERMISSIONS.recruitment.edit);
  const { can } = usePermission();
  const mayChooseManagers = can(PERMISSIONS.recruitment.manage);
  const currentManagerIds = editing ? editing.manager_ids : [];
  const managerNames = employees.filter((employee) => currentManagerIds.includes(employee.id)).map((employee) => employee.name).join(', ');
  const jobOptions = (options.data?.jobs ?? []).map((job) => ({ value: String(job.id), label: job.title }));

  const submit = handleSubmit((values) => {
    const base = {
      title: values.title.trim(), description: values.description.trim() || null,
      start_date: values.start_date || null, manager_ids: mayChooseManagers ? values.manager_ids.map(Number) : currentManagerIds,
      stages: stageBodiesOf(values.stages),
    };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body: base },
      { onSuccess: () => { toast.success(`"${base.title}" updated.`); onClose(); }, onError: fail });
    else mutations.create.mutate({ ...base, open_job_id: Number(values.open_job_id) },
      { onSuccess: () => { toast.success(`"${base.title}" opened.`); clearDraft(); onClose(); }, onError: fail });
  });

  return (
    <DialogContent size="xl" title={editing ? 'Update Recruitment' : 'Open Recruitment'}
      footer={(<><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={() => void submit()} disabled={busy || stagesLoading}>{busy ? 'Saving…' : 'Save'}</Button></>)}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }} className="grid gap-4 sm:grid-cols-2">
        {!editing && !fixedJob && (
          <ControlledField control={control} name="open_job_id" type="select" label="Open Job" required options={jobOptions} className="sm:col-span-2"
            placeholder={options.isPending ? 'Loading open jobs…' : jobOptions.length ? 'Select the open job' : 'No published open job without a recruitment'}
            helperText="Only published open jobs that have no recruitment yet (a job has one, ever). Publish a job in Open Jobs to see it here."
            onValueChange={(value) => {
              const job = options.data?.jobs.find((candidate) => String(candidate.id) === value);
              const previous = options.data?.jobs.find((candidate) => String(candidate.id) === chosenJobId);
              if (job && (!getValues('title') || getValues('title') === previous?.title)) setValue('title', job.title);
            }} />
        )}
        <ControlledField control={control} name="title" type="text" label="Title" required maxLength={150} placeholder="Backend Engineer" className="sm:col-span-2" />
        <FormField name="vacancies" type="text" label="Vacancies" value={vacancies !== undefined ? String(vacancies) : '—'} disabled helperText="Set on the job; edit the job to change it." />
        {editing && <FormField name="status" type="text" label="Status" value={RECRUITMENT_STATUS[editing.status].label} disabled
          helperText={`Follows the job "${editing.open_job_title}": open while the job is Open, closed otherwise. Open or close the job to change it.`} />}
        <ControlledField control={control} name="start_date" type="date" label="Start Date" min={today()} max={closingDate ?? undefined} />
        <FormField name="closing_date" type="text" label="Application Deadline" value={closingDate ? formatDate(closingDate) : '—'} disabled
          helperText="Set on the job; edit the job to change it." />
        {mayChooseManagers ? (
          <Controller control={control} name="manager_ids" render={({ field, fieldState }) => (
            <EmployeesField id="recruitment-managers" label="Recruitment Managers" className="sm:col-span-2" employees={employees} value={field.value} error={fieldState.error?.message} onChange={field.onChange}
              helperText="They see every stage of this recruitment and can move its candidates on or reject them." />
          )} />
        ) : (
          <FormField name="manager_ids_readonly" type="text" label="Recruitment Managers" className="sm:col-span-2" value={managerNames || (currentManagerIds.length ? `${currentManagerIds.length} chosen` : 'None chosen')} disabled
            helperText="Only an HR Manager or Admin can choose recruitment managers." />
        )}
        <ControlledField control={control} name="description" type="textarea" label="Description" rows={3} maxLength={5000} className="sm:col-span-2" />
        <Button variant="bare" type="submit" className="hidden" />
      </form>
      {/* Outside the <form>: the stage list has its own buttons, which must not submit the recruitment. */}
      <div className="mt-4">
        <Controller control={control} name="stages" render={({ field, fieldState }) => (
          <RecruitmentStagesEditor value={field.value} onChange={field.onChange} loading={stagesLoading} error={fieldState.error?.message ?? (fieldState.error as { root?: { message?: string } } | undefined)?.root?.message} />
        )} />
      </div>
    </DialogContent>
  );
}
