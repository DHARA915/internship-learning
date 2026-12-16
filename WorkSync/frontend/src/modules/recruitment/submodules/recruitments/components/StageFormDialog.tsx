import { useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { EmployeesField } from '@/components/common/EmployeesField';
import { useRecruitmentMutations, useStageManagerCandidates } from '@/hooks/queries/recruitment/useRecruitments';
import { STAGE_TYPE_OPTIONS } from '../../configuration/constants/stageTypes';
import { recruitmentStageSchema, type RecruitmentStageValues } from '../schemas/recruitment.schema';
import type { RecruitmentStage, RecruitmentStageBody } from '../types/recruitment.types';

export type StageFormTarget = { mode: 'create'; recruitmentId: number } | { mode: 'edit'; stage: RecruitmentStage } | null;

const EMPTY: RecruitmentStageValues = { name: '', stage_type: '', manager_ids: [] };
const valuesOf = (stage: RecruitmentStage): RecruitmentStageValues => ({ name: stage.name, stage_type: stage.stage_type, manager_ids: stage.manager_ids.map(String) });

/**
 * Add or edit one pipeline stage of a recruitment. A pipeline can be in any order and any mix of stage types. Any employee can be a stage manager. With `onSave` the
 * stage is handed back instead of saved (the recruitment form keeps its stages until the recruitment itself is saved).
 */
export function StageFormDialog({ target, onClose, onSave }: { target: StageFormTarget; onClose: () => void; onSave?: (body: RecruitmentStageBody) => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      {target && <Body key={target.mode === 'edit' ? target.stage.id : `create-${target.recruitmentId}`} target={target} onClose={onClose} onSave={onSave} />}
    </Dialog>
  );
}

function Body({ target, onClose, onSave }: { target: NonNullable<StageFormTarget>; onClose: () => void; onSave?: (body: RecruitmentStageBody) => void }) {
  const editing = target.mode === 'edit' ? target.stage : null;
  const recruitmentId = target.mode === 'edit' ? target.stage.recruitment_id : target.recruitmentId;
  const resolver = useMemo(() => zodResolver(recruitmentStageSchema), []);
  const { control, handleSubmit, setError } = useForm<RecruitmentStageValues>({ resolver, defaultValues: editing ? valuesOf(editing) : EMPTY });
  const mutations = useRecruitmentMutations();
  const busy = !onSave && (mutations.createStage.isPending || mutations.updateStage.isPending);
  const employees = useStageManagerCandidates(true).data ?? [];

  const submit = handleSubmit((values) => {
    const body: RecruitmentStageBody = {
      name: values.name.trim(), stage_type: values.stage_type as RecruitmentStage['stage_type'], manager_ids: values.manager_ids.map(Number),
    };
    // Inside the Open / Update Recruitment form the stage is only kept in the form; it is saved with the recruitment.
    if (onSave) { onSave(body); onClose(); return; }
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.updateStage.mutate({ stageId: editing.id, body }, { onSuccess: () => { toast.success(`Stage "${body.name}" updated.`); onClose(); }, onError: fail });
    else mutations.createStage.mutate({ id: recruitmentId, body }, { onSuccess: () => { toast.success(`Stage "${body.name}" added.`); onClose(); }, onError: fail });
  });

  return (
    <DialogContent size="md" title={editing ? 'Update Stage' : 'Add Stage'}
      footer={(<><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={() => void submit()} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></>)}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }} className="grid gap-4 sm:grid-cols-2">
        <ControlledField control={control} name="name" type="text" label="Stage Name" required maxLength={100} placeholder="Technical Interview" className="sm:col-span-2" />
        <ControlledField control={control} name="stage_type" type="select" label="Stage Type" required options={STAGE_TYPE_OPTIONS} placeholder="Select type" />
        <Controller control={control} name="manager_ids" render={({ field, fieldState }) => (
          <EmployeesField id="stage-managers" label="Stage Managers" className="sm:col-span-2" employees={employees} value={field.value} error={fieldState.error?.message} onChange={field.onChange}
            helperText="Any employee can be chosen. They see this stage on the Pipeline board and can move its candidates on or reject them." />
        )} />
        <Button variant="bare" type="submit" className="hidden" />
      </form>
    </DialogContent>
  );
}
