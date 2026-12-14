import { useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useRecruitmentMutations, useRecruitmentStages, useStageUsage } from '@/hooks/queries/recruitment/useRecruitments';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { RowActionButton, type DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { Badge } from '@/components/ui/badge';
import { STAGE_TYPE_LABEL } from '../../configuration/constants/stageTypes';
import type { RecruitmentStage } from '../types/recruitment.types';
import { StageFormDialog, type StageFormTarget } from './StageFormDialog';

const SEQUENCE_COLUMN: DataTableColumn<RecruitmentStage> = { key: 'sequence', header: 'Order', width: 80, text: (stage) => String(stage.sequence) };
const MANAGERS_COLUMN: DataTableColumn<RecruitmentStage> = { key: 'managers', header: 'Managers', width: 100, text: (stage) => (stage.manager_ids.length ? String(stage.manager_ids.length) : '') };
const TYPE_COLUMN: DataTableColumn<RecruitmentStage> = {
  key: 'stage_type', header: 'Type', width: 140, text: (stage) => STAGE_TYPE_LABEL[stage.stage_type], cell: (stage) => <Badge tone="info">{STAGE_TYPE_LABEL[stage.stage_type]}</Badge>,
};

interface Props { recruitmentId: number; can: { create: boolean; edit: boolean; delete: boolean } }

/** The pipeline stages of one recruitment, in order. Managing them (add, edit, remove) is an edit of the recruitment itself. */
export function RecruitmentStagesPanel({ recruitmentId, can }: Props) {
  const stages = useRecruitmentStages(recruitmentId);
  const { removeStage, reorderStages } = useRecruitmentMutations();
  const [form, setForm] = useState<StageFormTarget>(null);
  const [deleting, setDeleting] = useState<RecruitmentStage | null>(null);
  const usage = useStageUsage(deleting?.id ?? null);
  const rows = stages.data ?? [];

  const remove = () => {
    if (!deleting) return;
    removeStage.mutate(deleting.id, {
      onSuccess: () => { toast.success(`Stage "${deleting.name}" deleted.`); setDeleting(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };
  const reorder = (orderedIds: (string | number)[]) => {
    reorderStages.mutate({ id: recruitmentId, stageIds: orderedIds.map(Number) }, { onError: (error) => toast.error(error.message) });
  };
  const anyAction = can.edit;

  return (
    <ListPage<RecruitmentStage>
      title="Pipeline Stages" embedded
      summary={<h3 className="mb-2 text-sm font-semibold">Pipeline Stages ({rows.length})</h3>}
      createLabel="Add Stage" onCreate={can.edit ? () => setForm({ mode: 'create', recruitmentId }) : undefined}
      rows={rows} loading={stages.isPending} error={stages.isError ? (stages.error as Error) : null} onRetry={() => void stages.refetch()}
      primaryColumn={SEQUENCE_COLUMN} columns={[{ key: 'name', header: 'Name', width: 180, text: (stage) => stage.name }, TYPE_COLUMN, MANAGERS_COLUMN]}
      onReorderRows={can.edit ? reorder : undefined}
      emptyTitle="This recruitment has no stages yet."
      rowActions={anyAction ? (stage) => (
        <>
          {can.edit && <RowActionButton label={`Edit ${stage.name}`} onClick={() => setForm({ mode: 'edit', stage })}><SquarePen /></RowActionButton>}
          {can.edit && <RowActionButton tone="danger" label={`Delete ${stage.name}`} onClick={() => setDeleting(stage)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
    >
      <StageFormDialog target={form} onClose={() => setForm(null)} />
      <DeleteConfirmationDialog open={!!deleting} recordLabel={usage.data?.record_label ?? deleting?.name ?? ''}
        loading={usage.isPending} busy={removeStage.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
