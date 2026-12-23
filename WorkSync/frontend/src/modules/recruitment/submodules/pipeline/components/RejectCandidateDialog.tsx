import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { usePipelineMutations, usePipelineRejectionReasons } from '@/hooks/queries/recruitment/usePipeline';
import { rejectCandidateSchema, type RejectCandidateValues } from '../schemas/pipeline.schema';
import type { Candidate } from '../../candidates/types/candidate.types';

/** `stageId` is the "Cancelled" stage the rejection moves them into; null when the pipeline has none and they are rejected in the stage they are in. */
export interface RejectTarget { candidate: Candidate; stageId: number | null }

/** Rejecting a candidate, from any stage: it always needs a reason. */
export function RejectCandidateDialog({ target, onClose }: { target: RejectTarget | null; onClose: () => void }) {
  const reasons = usePipelineRejectionReasons(!!target);
  const { moveCandidate, rejectCandidate } = usePipelineMutations();
  const busy = moveCandidate.isPending || rejectCandidate.isPending;
  const { control, handleSubmit, setError, reset } = useForm<RejectCandidateValues>({ resolver: zodResolver(rejectCandidateSchema), defaultValues: { rejection_reason_id: '' } });
  const options = (reasons.data ?? []).map((reason) => ({ value: String(reason.id), label: reason.name }));

  const submit = handleSubmit((values) => {
    if (!target) return;
    const { candidate, stageId } = target;
    const body = { from_stage_id: candidate.stage_id, rejection_reason_id: Number(values.rejection_reason_id) };
    const handlers = {
      onSuccess: () => { toast.success(`"${candidate.name}" rejected.`); close(); },
      onError: (error: Error) => { setServerErrors(error, setError); toast.error(error.message); },
    };
    if (stageId === null) rejectCandidate.mutate({ candidateId: candidate.id, body }, handlers);
    else moveCandidate.mutate({ candidateId: candidate.id, body: { ...body, stage_id: stageId } }, handlers);
  });
  const close = () => { reset(); onClose(); };

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && close()}>
      {target && (
        <DialogContent title={`Reject ${target.candidate.name}?`}
          footer={(<><Button variant="outline" onClick={close} disabled={busy}>Cancel</Button><Button variant="destructive" onClick={() => void submit()} disabled={busy}>{busy ? 'Rejecting…' : 'Reject'}</Button></>)}>
          <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            <p className="mb-3 text-sm text-text-soft">
              {target.stageId === null
                ? 'This marks them Rejected and takes them off the Pipeline board. They stay in the Candidates list, under Rejected.'
                : 'This moves them to the Cancelled stage and marks them Rejected.'}
            </p>
            <ControlledField control={control} name="rejection_reason_id" type="select" label="Rejection Reason" required options={options} placeholder="Select reason" />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
