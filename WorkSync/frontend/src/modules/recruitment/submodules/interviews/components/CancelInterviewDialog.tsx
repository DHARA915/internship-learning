import { toast } from 'sonner';
import { ActionDialog } from '@/components/common/ActionDialog';
import { useInterviewMutations } from '@/hooks/queries/recruitment/useInterviews';
import { formatDateTime } from '@/utils/date';
import type { Interview } from '../types/interview.types';

interface Props { interview: Interview | null; onClose: () => void }

/** Confirms cancelling a scheduled interview (the Interviews page and a candidate's Interviews tab). The interview stays on record as Cancelled and frees the panel's and the candidate's time. */
export function CancelInterviewDialog({ interview, onClose }: Props) {
  const { cancel } = useInterviewMutations();
  const confirm = () => {
    if (!interview) return;
    cancel.mutate(interview.id, {
      onSuccess: () => { toast.success('Interview cancelled.'); onClose(); },
      onError: (error) => { toast.error(error.message); onClose(); },
    });
  };
  return (
    <ActionDialog open={!!interview} title="Cancel Interview" confirmLabel="Yes, cancel it" tone="danger" busy={cancel.isPending} onConfirm={confirm} onOpenChange={(open) => !open && onClose()}
      message={interview ? `Cancel the interview with ${interview.candidate_name} on ${formatDateTime(interview.scheduled_at)}? The panel and the candidate are free at that time again. You can schedule a new interview afterwards.` : ''} />
  );
}
