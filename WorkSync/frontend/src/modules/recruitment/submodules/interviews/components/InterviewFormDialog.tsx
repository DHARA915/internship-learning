import { useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FormField, setServerErrors } from '@/components/common/form-field';
import { EmployeesField } from '@/components/common/EmployeesField';
import { PERMISSIONS } from '@/hooks/auth/usePermission';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { useInterviewMutations } from '@/hooks/queries/recruitment/useInterviews';
import { INTERVIEW_MODE_OPTIONS, INTERVIEW_RATING_OPTIONS } from '../constants/interview.status';
import { interviewSchema, type InterviewValues } from '../schemas/interview.schema';
import type { Interview } from '../types/interview.types';

export type InterviewFormTarget = { mode: 'create'; candidateId: number; candidateName: string } | { mode: 'edit'; interview: Interview } | null;

const empty = (candidateId: number): InterviewValues => ({
  candidate_id: String(candidateId), scheduled_date: '', scheduled_time: '', mode: '', location: '', panelist_ids: [], status: 'scheduled', rating: '', feedback: '',
});
const valuesOf = (interview: Interview): InterviewValues => {
  const [date = '', time = ''] = interview.scheduled_at.slice(0, 16).split('T');
  return {
    candidate_id: String(interview.candidate_id), scheduled_date: date, scheduled_time: time, mode: interview.mode, location: interview.location ?? '',
    panelist_ids: interview.panelist_ids.map(String), status: interview.status, rating: interview.rating ? String(interview.rating) : '', feedback: interview.feedback ?? '',
  };
};

/** HR schedules or reschedules an interview for a candidate, with its panel; can also record the outcome here. The candidate is fixed and never changes. */
export function InterviewFormDialog({ target, onClose }: { target: InterviewFormTarget; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      {target && <Body key={target.mode === 'edit' ? target.interview.id : `create-${target.candidateId}`} target={target} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ target, onClose }: { target: NonNullable<InterviewFormTarget>; onClose: () => void }) {
  const editing = target.mode === 'edit' ? target.interview : null;
  const candidateName = target.mode === 'edit' ? target.interview.candidate_name : target.candidateName;
  const candidateId = target.mode === 'edit' ? target.interview.candidate_id : target.candidateId;
  const resolver = useMemo(() => zodResolver(interviewSchema(editing ? editing.scheduled_at.slice(0, 16) : null)), [editing]);
  const { control, handleSubmit, setError } = useForm<InterviewValues>({ resolver, defaultValues: editing ? valuesOf(editing) : empty(candidateId) });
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
      mutations.update.mutate({ id: editing.id, body: { ...body, status: values.status, rating: values.rating ? Number(values.rating) : null, feedback: values.feedback.trim() || null } }, {
        onSuccess: () => { toast.success('Interview updated.'); onClose(); }, onError: fail,
      });
    } else {
      mutations.create.mutate({ candidate_id: candidateId, ...body }, { onSuccess: () => { toast.success('Interview scheduled.'); onClose(); }, onError: fail });
    }
  });

  return (
    <DialogContent size="md" title={editing ? 'Reschedule Interview' : 'Schedule Interview'}
      footer={(<><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={() => void submit()} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></>)}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }} className="grid gap-4 sm:grid-cols-2">
        <FormField name="candidate" type="text" label="Candidate" value={candidateName} disabled className="sm:col-span-2" />
        <ControlledField control={control} name="scheduled_date" type="date" label="Date" required />
        <ControlledField control={control} name="scheduled_time" type="time" label="Time" required />
        <ControlledField control={control} name="mode" type="select" label="Mode" required options={INTERVIEW_MODE_OPTIONS} placeholder="Select mode" />
        <ControlledField control={control} name="location" type="text" label="Venue / Meeting Link" maxLength={255} placeholder="Office / video call link" />
        <Controller control={control} name="panelist_ids" render={({ field, fieldState }) => (
          <EmployeesField id="interview-panel" label="Interview Panel" className="sm:col-span-2" employees={employees} value={field.value} error={fieldState.error?.message} onChange={field.onChange}
            helperText="They take this interview and later give their rating and feedback." />
        )} />
        {editing && (
          <>
            <ControlledField control={control} name="status" type="select" label="Status" required
              options={[{ value: 'scheduled', label: 'Scheduled' }, { value: 'completed', label: 'Completed' }, { value: 'cancelled', label: 'Cancelled' }]} />
            <ControlledField control={control} name="rating" type="select" label="Rating" options={INTERVIEW_RATING_OPTIONS} placeholder="Not rated yet" />
            <ControlledField control={control} name="feedback" type="textarea" label="Feedback" rows={3} maxLength={2000} className="sm:col-span-2" />
          </>
        )}
        <Button variant="bare" type="submit" className="hidden" />
      </form>
    </DialogContent>
  );
}
