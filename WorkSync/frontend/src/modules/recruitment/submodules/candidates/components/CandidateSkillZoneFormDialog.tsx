import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useRecruitmentList } from '@/hooks/queries/recruitment/useRecruitmentLists';
import { useCandidateSkillZoneMutations } from '@/hooks/queries/recruitment/useCandidates';
import { skillZoneList } from '@/modules/recruitment';
import { candidateSkillZoneSchema, type CandidateSkillZoneValues } from '../schemas/candidate.schema';

const EMPTY: CandidateSkillZoneValues = { skill_zone_id: '', reason: '' };

/** Keeps a candidate in a skill zone pool for later roles. */
export function CandidateSkillZoneFormDialog({ candidateId, open, onClose }: { candidateId: number; open: boolean; onClose: () => void }) {
  const { control, handleSubmit, reset, setError } = useForm<CandidateSkillZoneValues>({ resolver: zodResolver(candidateSkillZoneSchema), defaultValues: EMPTY });
  const zones = useRecruitmentList(skillZoneList, { active: 'true' }, open);
  const options = (zones.data ?? []).map((zone) => ({ value: String(zone.id), label: zone.name }));
  const { add } = useCandidateSkillZoneMutations(candidateId);

  const submit = handleSubmit(async (values) => {
    try {
      await add.mutateAsync({ skillZoneId: Number(values.skill_zone_id), reason: values.reason.trim() || null });
      toast.success('Candidate added to the skill zone.');
      reset(EMPTY);
      onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not add the candidate to the skill zone');
    }
  });

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !add.isPending && onClose()}>
      {open && (
        <DialogContent title="Add To Skill Zone" footer={<Button disabled={add.isPending} onClick={() => void submit()}>{add.isPending ? 'Saving…' : 'Save'}</Button>}>
          <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }} className="grid gap-4">
            <ControlledField control={control} name="skill_zone_id" type="select" label="Skill Zone" required options={options} placeholder="Select skill zone" />
            <ControlledField control={control} name="reason" type="textarea" label="Reason" rows={3} maxLength={1000} placeholder="Why keep this candidate for later" />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
