import { useMemo } from 'react';
import { Controller } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FormField, setServerErrors } from '@/components/common/form-field';
import { EmployeesField } from '@/components/common/EmployeesField';
import { PERMISSIONS } from '@/hooks/auth/usePermission';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { useCandidates } from '@/hooks/queries/recruitment/useCandidates';
import { useInterviewMutations } from '@/hooks/queries/recruitment/useInterviews';
import { INTERVIEW_MODE_OPTIONS, INTERVIEW_STATUS_OPTIONS } from '../constants/interview.status';
import { interviewSchema, type InterviewValues } from '../schemas/interview.schema';
import type { Interview } from '../types/interview.types';

/** `create` with a candidate: the candidate is fixed (opened from their details). `create` without one: pick any active candidate in the dropdown. */
export type InterviewFormTarget = { mode: 'create'; candidate?: { id: number; name: string } } | { mode: 'edit'; interview: Interview } | null;

const empty = (candidateId: number | undefined): InterviewValues => ({
  candidate_id: candidateId ? String(candidateId) : '', scheduled_date: '', scheduled_time: '', mode: '', location: '', panelist_ids: [], status: 'scheduled',
});
const valuesOf = (interview: Interview): InterviewValues => {
  const [date = '', time = ''] = interview.scheduled_at.slice(0, 16).split('T');
  return {
    candidate_id: String(interview.candidate_id), scheduled_date: date, scheduled_time: time, mode: interview.mode, location: interview.location ?? '',
    panelist_ids: interview.panelist_ids.map(String), status: interview.status,
  };
};

/** HR schedules or reschedules an interview with its panel (the same dialog from the Interviews page and a candidate's details). The outcome is never entered here: only a panelist gives feedback. */
export function InterviewFormDialog({ target, onClose }: { target: InterviewFormTarget; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      {target && <Body key={target.mode === 'edit' ? target.interview.id : `create-${target.candidate?.id ?? 'any'}`} target={target} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ target, onClose }: { target: NonNullable<InterviewFormTarget>; onClose: () => void }) {
  const editing = target.mode === 'edit' ? target.interview : null;
  const fixedCandidate = target.mode === 'edit' ? { id: target.interview.candidate_id, name: target.interview.candidate_name } : target.candidate;
  const candidates = useCandidates({ active: 'true', page: 1, per_page: 100 }, !fixedCandidate);
  const candidateOptions = (candidates.data?.data ?? []).map((candidate) => ({ value: String(candidate.id), label: `${candidate.name} — ${candidate.recruitment_title}` }));
  const resolver = useMemo(() => zodResolver(interviewSchema(editing ? editing.scheduled_at.slice(0, 16) : null)), [editing]);
  const { control, handleSubmit, setError, clearDraft } = useDraftForm<InterviewValues>({ resolver, defaultValues: editing ? valuesOf(editing) : empty(fixedCandidate?.id) },
    { key: editing ? null : `interview:${fixedCandidate?.id ?? 'any'}` });
  const mutations = useInterviewMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const employees = usePickerEmployees(PERMISSIONS.interview.create);

  const submit = handleSubmit((values) => {
    const body = {
      scheduled_at: `${values.scheduled_date}T${values.scheduled_time}`, mode: values.mode as Interview['mode'], location: values.location.trim() || null,
      panelist_ids: values.panelist_ids.map(Number),
    };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) {
      mutations.update.mutate({ id: editing.id, body: { ...body, status: values.status } }, {
        onSuccess: () => { toast.success('Interview updated.'); onClose(); }, onError: fail,
      });
    } else {
      mutations.create.mutate({ candidate_id: Number(values.candidate_id), ...body }, { onSuccess: () => { toast.success('Interview scheduled.'); clearDraft(); onClose(); }, onError: fail });
    }
  });

  return (
    <DialogContent size="md" title={editing ? 'Reschedule Interview' : 'Schedule Interview'}
      footer={(<><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={() => void submit()} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></>)}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }} className="grid gap-4 sm:grid-cols-2">
        {fixedCandidate
          ? <FormField name="candidate" type="text" label="Candidate" value={fixedCandidate.name} disabled className="sm:col-span-2" />
          : <ControlledField control={control} name="candidate_id" type="select" label="Candidate" required options={candidateOptions} placeholder={candidates.isPending ? 'Loading candidates…' : 'Select candidate'} className="sm:col-span-2" />}
        <ControlledField control={control} name="scheduled_date" type="date" label="Date" required />
        <ControlledField control={control} name="scheduled_time" type="time" label="Time" required />
        <ControlledField control={control} name="mode" type="select" label="Mode" required options={INTERVIEW_MODE_OPTIONS} placeholder="Select mode" />
        <ControlledField control={control} name="location" type="text" label="Venue / Meeting Link" maxLength={255} placeholder="Office / video call link" />
        <Controller control={control} name="panelist_ids" render={({ field, fieldState }) => (
          <EmployeesField id="interview-panel" label="Interview Panel" className="sm:col-span-2" employees={employees} value={field.value} error={fieldState.error?.message} onChange={field.onChange}
            helperText="They take this interview and later give their rating and feedback." />
        )} />
        {editing && (
          <ControlledField control={control} name="status" type="select" label="Status" required className="sm:col-span-2"
            options={INTERVIEW_STATUS_OPTIONS.filter((option) => option.value !== 'completed')} />
        )}
        <Button variant="bare" type="submit" className="hidden" />
      </form>
    </DialogContent>
  );
}
