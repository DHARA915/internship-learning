import { useEffect } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useRecruitmentList } from '@/hooks/queries/recruitment/useRecruitmentLists';
import { useCandidateSkillZoneMutations } from '@/hooks/queries/recruitment/useCandidates';
import { skillZoneList } from '@/modules/recruitment';
import { candidateSkillZoneSchema, type CandidateSkillZoneValues } from '../schemas/candidate.schema';

const EMPTY: CandidateSkillZoneValues = { skill_zone_id: '' };

/** Keeps a candidate in a skill zone pool for later roles. "Save And Add Another" keeps the dialog open so several pools can be added in a row. */
export function CandidateSkillZoneFormDialog({ candidateId, open, onClose }: { candidateId: number; open: boolean; onClose: () => void }) {
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<CandidateSkillZoneValues>({ resolver: zodResolver(candidateSkillZoneSchema), defaultValues: EMPTY }, { key: open ? `candidate-skill-zone:${candidateId}` : null });

  // Reopening brings back a skill zone that was picked but not saved.
  useEffect(() => {
    if (open) reset(applyDraft(EMPTY));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  const zones = useRecruitmentList(skillZoneList, { active: 'true' }, open);
  const options = (zones.data ?? []).map((zone) => ({ value: String(zone.id), label: zone.name }));
  const { add } = useCandidateSkillZoneMutations(candidateId);

  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      await add.mutateAsync(Number(values.skill_zone_id));
      toast.success('Candidate added to the skill zone.');
      clearDraft();
      if (another) reset(EMPTY); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not add the candidate to the skill zone');
    }
  })();

  const footer = (
    <>
      <Button variant="soft" disabled={add.isPending} onClick={() => void submit(true)}>Save And Add Another</Button>
      <Button disabled={add.isPending} onClick={() => void submit(false)}>{add.isPending ? 'Saving…' : 'Save'}</Button>
    </>
  );

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !add.isPending && onClose()}>
      {open && (
        <DialogContent title="Add To Skill Zone" footer={footer}>
          <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }} className="grid gap-4">
            <ControlledField control={control} name="skill_zone_id" type="select" label="Skill Zone" required options={options} placeholder="Select skill zone" />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
