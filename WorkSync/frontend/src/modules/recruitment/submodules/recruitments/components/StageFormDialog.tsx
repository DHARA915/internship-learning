import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, FormField, setServerErrors } from '@/components/common/form-field';
import { EmployeesField } from '@/components/common/EmployeesField';
import { useRecruitmentList } from '@/hooks/queries/recruitment/useRecruitmentLists';
import { useRecruitmentMutations, useStageManagerCandidates } from '@/hooks/queries/recruitment/useRecruitments';
import { StageTemplateFormDialog, stageTemplateList, type StageTemplate } from '@/modules/recruitment';
import { STAGE_TYPE_OPTIONS } from '../../configuration/constants/stageTypes';
import { recruitmentStageSchema, type RecruitmentStageValues } from '../schemas/recruitment.schema';
import type { RecruitmentStage, RecruitmentStageBody } from '../types/recruitment.types';

export type StageFormTarget = { mode: 'create'; recruitmentId: number } | { mode: 'edit'; stage: RecruitmentStage } | null;

const EMPTY: RecruitmentStageValues = { name: '', stage_type: '', manager_ids: [] };
const valuesOf = (stage: RecruitmentStage): RecruitmentStageValues => ({ name: stage.name, stage_type: stage.stage_type, manager_ids: stage.manager_ids.map(String) });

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
  const { control, handleSubmit, setError, setValue } = useForm<RecruitmentStageValues>({ resolver, defaultValues: editing ? valuesOf(editing) : EMPTY });
  const mutations = useRecruitmentMutations();
  const busy = mutations.createStage.isPending || mutations.updateStage.isPending;
  const employees = useStageManagerCandidates(true).data ?? [];

  const templates = useRecruitmentList(stageTemplateList, {}, true);
  const templateOptions = (templates.data ?? []).map((template) => ({ value: String(template.id), label: template.name }));
  const [templateId, setTemplateId] = useState('');
  const [creatingTemplate, setCreatingTemplate] = useState(false);
  const applyTemplate = (id: string, template?: StageTemplate) => {
    setTemplateId(id);
    const picked = template ?? (templates.data ?? []).find((item) => String(item.id) === id);
    if (picked) { setValue('name', picked.name, { shouldValidate: true }); setValue('stage_type', picked.stage_type, { shouldValidate: true }); }
  };

  const submit = handleSubmit((values) => {
    const body: RecruitmentStageBody = {
      name: values.name.trim(), stage_type: values.stage_type as RecruitmentStage['stage_type'], manager_ids: values.manager_ids.map(Number),
    };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.updateStage.mutate({ stageId: editing.id, body }, { onSuccess: () => { toast.success(`Stage "${body.name}" updated.`); onClose(); }, onError: fail });
    else mutations.createStage.mutate({ id: recruitmentId, body }, { onSuccess: () => { toast.success(`Stage "${body.name}" added.`); onClose(); }, onError: fail });
  });

  return (
    <DialogContent size="md" title={editing ? 'Update Stage' : 'Add Stage'}
      footer={(<><Button variant="outline" onClick={onClose} disabled={busy}>Cancel</Button><Button onClick={() => void submit()} disabled={busy}>{busy ? 'Saving…' : 'Save'}</Button></>)}>
      <form noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }} className="grid gap-4 sm:grid-cols-2">
        <FormField type="select" id="stage-template" name="stage-template" label="Use A Stage Template" options={templateOptions} value={templateId} onChange={(value) => applyTemplate(value)}
          placeholder="Select a template" createLabel="Create stage template" onCreate={() => setCreatingTemplate(true)} className="sm:col-span-2"
          helperText="Picks a reusable stage's name and type; still freely editable below." />
        <ControlledField control={control} name="name" type="text" label="Stage Name" required maxLength={100} placeholder="Technical Interview" className="sm:col-span-2" />
        <ControlledField control={control} name="stage_type" type="select" label="Stage Type" required options={STAGE_TYPE_OPTIONS} placeholder="Select type" />
        <Controller control={control} name="manager_ids" render={({ field, fieldState }) => (
          <EmployeesField id="stage-managers" label="Stage Managers" className="sm:col-span-2" employees={employees} value={field.value} error={fieldState.error?.message} onChange={field.onChange}
            helperText="They see and work the candidates in this stage. Only employees who already have Recruitment Pipeline access (Reporting Manager role, or HR) are offered." />
        )} />
        <Button variant="bare" type="submit" className="hidden" />
      </form>

      <StageTemplateFormDialog target={creatingTemplate ? 'new' : null} onClose={() => setCreatingTemplate(false)}
        onCreated={(template) => applyTemplate(String(template.id), template)} />
    </DialogContent>
  );
}
