import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useRecruitmentList } from '@/hooks/queries/recruitment/useRecruitmentLists';
import { rejectionReasonList } from '@/modules/recruitment';
import { usePipelineMutations } from '../hooks/usePipeline';
import { rejectCandidateSchema, type RejectCandidateValues } from '../schemas/pipeline.schema';
import type { Candidate } from '../../candidates/types/candidate.types';

export interface RejectTarget { candidate: Candidate; stageId: number }

/** Moving a candidate into a "Cancelled" stage is a rejection: it needs a reason, like rejecting a candidate anywhere else. */
export function RejectCandidateDialog({ target, onClose }: { target: RejectTarget | null; onClose: () => void }) {
  const reasons = useRecruitmentList(rejectionReasonList, { active: 'true' }, !!target);
  const { moveCandidate } = usePipelineMutations();
  const { control, handleSubmit, setError, reset } = useForm<RejectCandidateValues>({ resolver: zodResolver(rejectCandidateSchema), defaultValues: { rejection_reason_id: '' } });
  const options = (reasons.data ?? []).map((reason) => ({ value: String(reason.id), label: reason.name }));

  const submit = handleSubmit((values) => {
    if (!target) return;
    moveCandidate.mutate({ candidateId: target.candidate.id, body: { stage_id: target.stageId, rejection_reason_id: Number(values.rejection_reason_id) } }, {
      onSuccess: () => { toast.success(`"${target.candidate.name}" rejected.`); close(); },
      onError: (error) => { setServerErrors(error, setError); toast.error(error.message); },
    });
  });
  const close = () => { reset(); onClose(); };

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && close()}>
      {target && (
        <DialogContent title={`Reject ${target.candidate.name}?`}
          footer={(<><Button variant="outline" onClick={close} disabled={moveCandidate.isPending}>Cancel</Button><Button variant="destructive" onClick={() => void submit()} disabled={moveCandidate.isPending}>{moveCandidate.isPending ? 'Rejecting…' : 'Reject'}</Button></>)}>
          <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            <p className="mb-3 text-sm text-text-soft">This moves them to the Cancelled stage and marks them Rejected.</p>
            <ControlledField control={control} name="rejection_reason_id" type="select" label="Rejection Reason" required options={options} placeholder="Select reason" />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
