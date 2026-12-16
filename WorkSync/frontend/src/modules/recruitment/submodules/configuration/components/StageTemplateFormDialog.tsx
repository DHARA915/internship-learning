import { useEffect } from 'react';

import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { useRecruitmentListMutations } from '@/hooks/queries/recruitment/useRecruitmentLists';
import { STAGE_TYPE_OPTIONS } from '../constants/stageTypes';
import { stageTemplateList } from '../constants/configLists';
import { stageTemplateSchema, type StageTemplateValues } from '../schemas/stageTemplate.schema';
import type { StageTemplate, StageTemplateBody, StageType } from '../types/recruitmentConfig.types';

const EMPTY: StageTemplateValues = { name: '', stage_type: '' as StageType };

interface Props {
  target: 'new' | StageTemplate | null;
  onClose: () => void;
  /** Called with the saved template after a create (not an edit) — lets a form that opened this inline (e.g. "Create stage template") pick it right away. */
  onCreated?: (template: StageTemplate) => void;
}

/** The Stage Templates form: name, stage type, and an optional order. */
export function StageTemplateFormDialog({ target, onClose, onCreated }: Props) {
  const editing = target && target !== 'new' ? target : undefined;
  const { create, update } = useRecruitmentListMutations(stageTemplateList);
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<StageTemplateValues>({ resolver: zodResolver(stageTemplateSchema), defaultValues: EMPTY }, { key: target === 'new' ? 'stage-template' : null });

  useEffect(() => {
    if (target) reset(editing ? { name: editing.name, stage_type: editing.stage_type } : applyDraft(EMPTY));
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = (another: boolean) => handleSubmit(async (values) => {
    try {
      const body: StageTemplateBody = { name: values.name.trim(), stage_type: values.stage_type };
      const saved = editing ? await update.mutateAsync({ id: editing.id, body }) : await create.mutateAsync(body);
      toast.success(`Stage "${saved.name}" ${editing ? 'updated' : 'created'}.`);
      if (!editing) { clearDraft(); onCreated?.(saved); }
      if (another) reset(EMPTY); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : 'Could not save the stage');
    }
  })();
  const busy = create.isPending || update.isPending;

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && onClose()}>
      {target && (
        <DialogContent title={editing ? 'Update Stage Template' : 'Create Stage Template'} footer={<>
          {!editing && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
          <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
        </>}>
          <form className="space-y-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
            <ControlledField control={control} name="name" type="text" label="Stage Name" placeholder="Screening" required maxLength={100} />
            <ControlledField control={control} name="stage_type" type="select" label="Stage Type" options={STAGE_TYPE_OPTIONS} required />
            <Button variant="bare" type="submit" className="hidden" />
          </form>
        </DialogContent>
      )}
    </Dialog>
  );
}
