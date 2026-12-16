import { useMemo } from 'react';
import { Controller, useWatch } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FormField, setServerErrors } from '@/components/common/form-field';
import { EmployeesField } from '@/components/common/EmployeesField';
import { PERMISSIONS } from '@/hooks/auth/usePermission';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { useCandidateFilterOptions, useCandidates } from '@/hooks/queries/recruitment/useCandidates';
import { useInterviewAvailability, useInterviewMutations } from '@/hooks/queries/recruitment/useInterviews';
import { INTERVIEW_MODE_OPTIONS, INTERVIEW_STATUS_OPTIONS } from '../constants/interview.status';
import { interviewSchema, type InterviewValues } from '../schemas/interview.schema';
import { formatDateTime } from '@/utils/date';
import type { Interview, InterviewBusy } from '../types/interview.types';

/** `create` with a candidate: the candidate is fixed (opened from their details). `create` without one: pick any active candidate in the dropdown. */
export type InterviewFormTarget = { mode: 'create'; candidate?: { id: number; name: string } } | { mode: 'edit'; interview: Interview } | null;

const empty = (candidateId: number | undefined): InterviewValues => ({
  recruitment_id: '', candidate_id: candidateId ? String(candidateId) : '', scheduled_date: '', scheduled_time: '', ends_time: '', mode: '', location: '', panelist_ids: [], status: 'scheduled',
});
const valuesOf = (interview: Interview): InterviewValues => {
  const [date = '', time = ''] = interview.scheduled_at.slice(0, 16).split('T');
  const endTime = interview.ends_at.slice(11, 16);
  return {
    recruitment_id: '', candidate_id: String(interview.candidate_id), scheduled_date: date, scheduled_time: time, ends_time: endTime, mode: interview.mode, location: interview.location ?? '',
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
  const resolver = useMemo(() => zodResolver(interviewSchema(editing ? editing.scheduled_at.slice(0, 16) : null)), [editing]);
  const { control, handleSubmit, setError, setValue, clearDraft } = useDraftForm<InterviewValues>({ resolver, defaultValues: editing ? valuesOf(editing) : empty(fixedCandidate?.id) },
    { key: editing ? null : `interview:${fixedCandidate?.id ?? 'any'}` });
  // Scheduling from the Interviews page: pick the recruitment first and the candidate list narrows to its candidates (the candidate can still be picked without it).
  const recruitmentChoices = useCandidateFilterOptions(!fixedCandidate);
  const recruitmentOptions = (recruitmentChoices.data?.recruitments ?? []).map((recruitment) => ({ value: String(recruitment.id), label: recruitment.title }));
  const chosenRecruitment = useWatch({ control, name: 'recruitment_id' });
  const candidates = useCandidates({ active: 'true', recruitment_id: chosenRecruitment || undefined, page: 1, per_page: 100 }, !fixedCandidate);
  const candidateOptions = (candidates.data?.data ?? []).map((candidate) => ({ value: String(candidate.id), label: chosenRecruitment ? candidate.name : `${candidate.name} — ${candidate.recruitment_title}` }));
  const mutations = useInterviewMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const employees = usePickerEmployees(PERMISSIONS.interview.create);

  // While the time and panel are filled in, ask who is already busy then, so the clash shows before Save (the server checks again on save).
  const [chosenDate, startTime, endTime, chosenPanel, chosenCandidate, chosenStatus] = useWatch({ control, name: ['scheduled_date', 'scheduled_time', 'ends_time', 'panelist_ids', 'candidate_id', 'status'] });
  const timeChosen = !!chosenDate && !!startTime && !!endTime && endTime > startTime;
  const availability = useInterviewAvailability({
    scheduled_at: `${chosenDate}T${startTime}`, ends_at: `${chosenDate}T${endTime}`, panelist_ids: chosenPanel.join(','),
    candidate_id: chosenCandidate ? Number(chosenCandidate) : undefined, exclude_id: editing?.id,
  }, timeChosen && chosenStatus === 'scheduled' && (chosenPanel.length > 0 || !!chosenCandidate));
  const busyNow: InterviewBusy[] = timeChosen && chosenStatus === 'scheduled' ? availability.data?.busy ?? [] : [];
  const panelBusy = busyNow.filter((entry) => entry.kind === 'panelist' && entry.employee_id !== null && chosenPanel.includes(String(entry.employee_id)));
  const busyMessage = panelBusy.length
    ? `${panelBusy.map((entry) => `${entry.employee_name} already has an interview with ${entry.candidate_name} from ${formatDateTime(entry.scheduled_at)} to ${formatDateTime(entry.ends_at)}.`).join(' ')} Choose another time or another panel member.`
    : undefined;
  const candidateBusy = busyNow.find((entry) => entry.kind === 'candidate');
  const candidateMessage = candidateBusy ? `${candidateBusy.candidate_name} already has an interview from ${formatDateTime(candidateBusy.scheduled_at)} to ${formatDateTime(candidateBusy.ends_at)}. Choose a different time.` : undefined;

  const submit = handleSubmit((values) => {
    const body = {
      scheduled_at: `${values.scheduled_date}T${values.scheduled_time}`, ends_at: `${values.scheduled_date}T${values.ends_time}`, mode: values.mode as Interview['mode'], location: values.location.trim() || null,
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
          : (
            <>
              <ControlledField control={control} name="recruitment_id" type="select" label="Recruitment" options={recruitmentOptions} clearable className="sm:col-span-2"
                placeholder={recruitmentChoices.isPending ? 'Loading recruitments…' : 'All recruitments'} onValueChange={() => setValue('candidate_id', '')}
                helperText="Choose a recruitment to list only its candidates." />
              <ControlledField control={control} name="candidate_id" type="select" label="Candidate" required options={candidateOptions} className="sm:col-span-2"
                placeholder={candidates.isPending ? 'Loading candidates…' : chosenRecruitment && candidateOptions.length === 0 ? 'No active candidate in this recruitment' : 'Select candidate'} />
            </>
          )}
        <ControlledField control={control} name="scheduled_date" type="date" label="Date" required />
        <ControlledField control={control} name="scheduled_time" type="time" label="Start Time" required fallbackError={candidateMessage} />
        <ControlledField control={control} name="ends_time" type="time" label="End Time" required />
        <ControlledField control={control} name="mode" type="select" label="Mode" required options={INTERVIEW_MODE_OPTIONS} placeholder="Select mode" />
        <ControlledField control={control} name="location" type="text" label="Venue / Meeting Link" maxLength={255} placeholder="Office / video call link" />
        <Controller control={control} name="panelist_ids" render={({ field, fieldState }) => (
          <EmployeesField id="interview-panel" label="Interview Panel" className="sm:col-span-2" employees={employees} value={field.value} error={fieldState.error?.message ?? busyMessage} onChange={field.onChange}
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
