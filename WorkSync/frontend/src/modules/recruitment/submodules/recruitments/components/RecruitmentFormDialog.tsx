import { useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FormField, setServerErrors } from '@/components/common/form-field';
import { EmployeesField } from '@/components/common/EmployeesField';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { formatDate } from '@/utils/date';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { useRecruitmentMutations } from '@/hooks/queries/recruitment/useRecruitments';
import { RECRUITMENT_STATUS_OPTIONS } from '../constants/recruitment.status';
import { recruitmentSchema, type RecruitmentValues } from '../schemas/recruitment.schema';
import type { Recruitment } from '../types/recruitment.types';

export type RecruitmentFormTarget =
  | { mode: 'create'; openJobId: number; jobTitle: string; jobVacancies: number; jobClosingDate: string | null }
  | { mode: 'edit'; recruitment: Recruitment }
  | null;

const today = () => new Date().toISOString().slice(0, 10);
const empty = (jobTitle: string): RecruitmentValues => ({
  title: jobTitle, description: '', start_date: today(), status: 'open', manager_ids: [],
});
const valuesOf = (recruitment: Recruitment): RecruitmentValues => ({
  title: recruitment.title, description: recruitment.description ?? '',
  start_date: recruitment.start_date ?? '', status: recruitment.status, manager_ids: recruitment.manager_ids.map(String),
});

/**
 * Opens or edits a recruitment (a hiring drive) for one Open Job. Closing is done through `status`, like Open Jobs. Choosing the Recruitment Managers (who run the
 * whole recruitment and may move its candidates through every stage) takes `recruitment.recruitment.manage` (HR Manager and Admin); everyone else sees them read-only.
 */
export function RecruitmentFormDialog({ target, onClose }: { target: RecruitmentFormTarget; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      {target && <Body key={target.mode === 'edit' ? target.recruitment.id : `create-${target.openJobId}`} target={target} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ target, onClose }: { target: NonNullable<RecruitmentFormTarget>; onClose: () => void }) {
  const editing = target.mode === 'edit' ? target.recruitment : null;
  const openJobId = target.mode === 'edit' ? target.recruitment.open_job_id : target.openJobId;
  const vacancies = target.mode === 'edit' ? target.recruitment.open_job_vacancies : target.jobVacancies;
  const closingDate = target.mode === 'edit' ? target.recruitment.open_job_closing_date : target.jobClosingDate;
  const jobOpen = target.mode === 'edit' ? target.recruitment.open_job_status === 'open' : true;
  const resolver = useMemo(() => zodResolver(recruitmentSchema(editing?.start_date ?? null, closingDate)), [editing, closingDate]);
  const { control, handleSubmit, setError } = useForm<RecruitmentValues>({
    resolver, defaultValues: editing ? valuesOf(editing) : empty(target.mode === 'create' ? target.jobTitle : ''),
  });
  const mutations = useRecruitmentMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const employees = usePickerEmployees(PERMISSIONS.recruitment.edit);
  const { can } = usePermission();
  const mayChooseManagers = can(PERMISSIONS.recruitment.manage);
  const currentManagerIds = editing ? editing.manager_ids : [];
  const managerNames = employees.filter((employee) => currentManagerIds.includes(employee.id)).map((employee) => employee.name).join(', ');

  const submit = handleSubmit((values) => {
    const base = {
      title: values.title.trim(), description: values.description.trim() || null,
      start_date: values.start_date || null, manager_ids: mayChooseManagers ? values.manager_ids.map(Number) : currentManagerIds,
    };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body: { ...base, status: values.status as Recruitment['status'] } },
      { onSuccess: () => { toast.success(`"${base.title}" updated.`); onClose(); }, onError: fail });
    else mutations.create.mutate({ ...base, open_job_id: openJobId },
      { onSuccess: () => { toast.success(`"${base.title}" opened.`); onClose(); }, onError: fail });
  });

  return (
    <DialogContent size="lg" title={editing ? 'Update Recruitment' : 'Open Recruitment'}
      footer={(<><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={() => void submit()} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></>)}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }} className="grid gap-4 sm:grid-cols-2">
        <ControlledField control={control} name="title" type="text" label="Title" required maxLength={150} placeholder="Backend Engineer" className="sm:col-span-2" />
        <FormField name="vacancies" type="number" label="Vacancies" value={vacancies} disabled helperText="Set on the job; edit the job to change it." />
        {editing && <ControlledField control={control} name="status" type="select" label="Status" required options={RECRUITMENT_STATUS_OPTIONS} disabled={!jobOpen}
          helperText={jobOpen ? undefined : `"${editing.open_job_title}" is ${editing.open_job_status === 'draft' ? 'still a draft' : 'closed'}, so this recruitment can't be opened. Open the job first.`} />}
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
    </DialogContent>
  );
}
