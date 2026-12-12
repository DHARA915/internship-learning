import { useMemo } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { EmployeesField } from '@/components/common/EmployeesField';
import { PERMISSIONS } from '@/hooks/auth/usePermission';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { useRecruitmentMutations } from '@/hooks/queries/recruitment/useRecruitments';
import { STAGE_TYPE_OPTIONS } from '../../configuration/constants/stageTypes';
import { recruitmentStageSchema, type RecruitmentStageValues } from '../schemas/recruitment.schema';
import type { RecruitmentStage, RecruitmentStageBody } from '../types/recruitment.types';

export type StageFormTarget = { mode: 'create'; recruitmentId: number } | { mode: 'edit'; stage: RecruitmentStage } | null;

const EMPTY: RecruitmentStageValues = { name: '', stage_type: '', sequence: '', manager_ids: [] };
const valuesOf = (stage: RecruitmentStage): RecruitmentStageValues => ({ name: stage.name, stage_type: stage.stage_type, sequence: String(stage.sequence), manager_ids: stage.manager_ids.map(String) });

/** Add or edit one pipeline stage of a recruitment. The first stage must be "Initial" and the last "Hired" — the server checks this and explains if it would break. */
export function StageFormDialog({ target, onClose }: { target: StageFormTarget; onClose: () => void }) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && onClose()}>
      {target && <Body key={target.mode === 'edit' ? target.stage.id : `create-${target.recruitmentId}`} target={target} onClose={onClose} />}
    </Dialog>
  );
}

function Body({ target, onClose }: { target: NonNullable<StageFormTarget>; onClose: () => void }) {
  const editing = target.mode === 'edit' ? target.stage : null;
  const recruitmentId = target.mode === 'edit' ? target.stage.recruitment_id : target.recruitmentId;
  const resolver = useMemo(() => zodResolver(recruitmentStageSchema), []);
  const { control, handleSubmit, setError } = useForm<RecruitmentStageValues>({ resolver, defaultValues: editing ? valuesOf(editing) : EMPTY });
  const mutations = useRecruitmentMutations();
  const busy = mutations.createStage.isPending || mutations.updateStage.isPending;
  const employees = usePickerEmployees(PERMISSIONS.recruitment.edit);

  const submit = handleSubmit((values) => {
    const body: RecruitmentStageBody = {
      name: values.name.trim(), stage_type: values.stage_type as RecruitmentStage['stage_type'], sequence: values.sequence ? Number(values.sequence) : undefined,
      manager_ids: values.manager_ids.map(Number),
    };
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
        <ControlledField control={control} name="sequence" type="number" label="Order" placeholder="Leave empty to add last" />
        <Controller control={control} name="manager_ids" render={({ field, fieldState }) => (
          <EmployeesField id="stage-managers" label="Stage Managers" className="sm:col-span-2" employees={employees} value={field.value} error={fieldState.error?.message} onChange={field.onChange}
            helperText="They see and work the candidates in this stage." />
        )} />
        <Button variant="bare" type="submit" className="hidden" />
      </form>
    </DialogContent>
  );
}
