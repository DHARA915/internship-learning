import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FormField, setServerErrors } from '@/components/common/form-field';
import { useInterviewMutations } from '@/hooks/queries/recruitment/useInterviews';
import { formatDateTime } from '@/utils/date';
import { INTERVIEW_RATING_OPTIONS } from '../constants/interview.status';
import { interviewFeedbackSchema, type InterviewFeedbackValues } from '../schemas/interview.schema';
import type { Interview } from '../types/interview.types';

const valuesOf = (interview: Interview): InterviewFeedbackValues => ({
  rating: interview.my_feedback?.rating ? String(interview.my_feedback.rating) : '', feedback: interview.my_feedback?.feedback ?? '',
});

/**
 * A panel member's own rating and feedback on the interview they take. Every member writes theirs separately (and only sees their own); the interview is
 * Completed once the whole panel has rated it, and HR reads each member's. Nothing about the schedule or panel can be changed here.
 */
export function InterviewFeedbackDialog({ interview, onClose }: { interview: Interview | null; onClose: () => void }) {
  return (
    <Dialog open={!!interview} onOpenChange={(open) => !open && onClose()}>
      {interview && <Body key={interview.id} interview={interview} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ interview, onClose }: { interview: Interview; onClose: () => void }) {
  const { control, handleSubmit, setError } = useForm<InterviewFeedbackValues>({ resolver: zodResolver(interviewFeedbackSchema), defaultValues: valuesOf(interview) });
  const { giveFeedback } = useInterviewMutations();

  const submit = handleSubmit((values) => {
    giveFeedback.mutate({ id: interview.id, body: { rating: Number(values.rating), feedback: values.feedback.trim() || null } }, {
      onSuccess: () => { toast.success('Your feedback is saved.'); onClose(); },
      onError: (error) => { setServerErrors(error, setError); toast.error(error.message); },
    });
  });

  return (
    <DialogContent title={interview.my_feedback ? 'Update Your Feedback' : 'Give Your Feedback'}
      footer={<Button disabled={giveFeedback.isPending} onClick={() => void submit()}>{giveFeedback.isPending ? 'Saving…' : 'Save'}</Button>}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }} className="grid gap-4">
        <FormField name="candidate" type="text" label="Candidate" value={interview.candidate_name} disabled />
        <FormField name="scheduled_at" type="text" label="Scheduled At" value={formatDateTime(interview.scheduled_at)} disabled />
        <FormField name="ends_at" type="text" label="Ends At" value={formatDateTime(interview.ends_at)} disabled />
        <ControlledField control={control} name="rating" type="select" label="Rating" required options={INTERVIEW_RATING_OPTIONS} placeholder="Select rating" />
        <ControlledField control={control} name="feedback" type="textarea" label="Feedback" rows={4} maxLength={2000}
          helperText="Only you and HR can read this; the other panel members write their own." />
        <Button variant="bare" type="submit" className="hidden" />
      </form>
    </DialogContent>
  );
}
