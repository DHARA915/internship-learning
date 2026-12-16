import { useState } from 'react';
import { Eye, SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { usePickerEmployees } from '@/hooks/queries/employee/usePickerEmployees';
import { useRecruitmentMutations, useRecruitmentStages, useStageUsage } from '@/hooks/queries/recruitment/useRecruitments';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { RowActionButton, type DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { Badge } from '@/components/ui/badge';
import { STAGE_TYPE_LABEL } from '../../configuration/constants/stageTypes';
import type { RecruitmentStage } from '../types/recruitment.types';
import { StageFormDialog, type StageFormTarget } from './StageFormDialog';

const SEQUENCE_COLUMN: DataTableColumn<RecruitmentStage> = { key: 'sequence', header: 'Order', width: 80, text: (stage) => String(stage.sequence) };
const NAME_COLUMN: DataTableColumn<RecruitmentStage> = { key: 'name', header: 'Stage Name', width: 200, text: (stage) => stage.name };
const TYPE_COLUMN: DataTableColumn<RecruitmentStage> = {
  key: 'stage_type', header: 'Type', width: 140, text: (stage) => STAGE_TYPE_LABEL[stage.stage_type], cell: (stage) => <Badge tone="info">{STAGE_TYPE_LABEL[stage.stage_type]}</Badge>,
};

interface Props { recruitmentId: number; can: { create: boolean; edit: boolean; delete: boolean } }

/**
 * The pipeline stages of one recruitment, in order. Managing them (add, edit, remove) is an edit of the recruitment itself. A stage opens in view mode from the eye icon
 * (a row of a drag-to-reorder table does not take a click, so the eye is the way in, for viewers and editors alike).
 */
export function RecruitmentStagesPanel({ recruitmentId, can }: Props) {
  const stages = useRecruitmentStages(recruitmentId);
  const { removeStage, reorderStages } = useRecruitmentMutations();
  const [form, setForm] = useState<StageFormTarget>(null);
  const [deleting, setDeleting] = useState<RecruitmentStage | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const employees = usePickerEmployees(P.recruitment.view);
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
  const viewed = rows.find((stage) => stage.id === viewing);
  const managerNames = (stage: RecruitmentStage) => employees.filter((employee) => stage.manager_ids.includes(employee.id)).map((employee) => employee.name).join(', ')
    || (stage.manager_ids.length ? `${stage.manager_ids.length} chosen` : 'None');

  return (
    <ListPage<RecruitmentStage>
      title="Pipeline Stages" embedded
      summary={<h3 className="mb-2 text-sm font-semibold">Pipeline Stages ({rows.length})</h3>}
      createLabel="Add Stage" onCreate={can.edit ? () => setForm({ mode: 'create', recruitmentId }) : undefined}
      rows={rows} loading={stages.isPending} error={stages.isError ? (stages.error as Error) : null} onRetry={() => void stages.refetch()}
      primaryColumn={SEQUENCE_COLUMN} columns={[NAME_COLUMN, TYPE_COLUMN]}
      onReorderRows={can.edit ? reorder : undefined}
      emptyTitle="This recruitment has no stages yet."
      rowActions={(stage) => (
        <>
          <RowActionButton label={`View ${stage.name}`} onClick={() => setViewing(stage.id)}><Eye /></RowActionButton>
          {can.edit && <RowActionButton label={`Edit ${stage.name}`} onClick={() => setForm({ mode: 'edit', stage })}><SquarePen /></RowActionButton>}
          {can.edit && <RowActionButton tone="danger" label={`Delete ${stage.name}`} onClick={() => setDeleting(stage)}><Trash2 /></RowActionButton>}
        </>
      )}
    >
      {viewed && (
        <RecordDetailDialog title={viewed.name} onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)} layout="inline"
          facts={[...factsFromColumns([SEQUENCE_COLUMN, NAME_COLUMN, TYPE_COLUMN], viewed), { label: 'Stage Managers', value: managerNames(viewed), wide: true }]}
          actions={[
            can.edit && { label: 'Edit', variant: 'outline', onClick: () => { setViewing(null); setForm({ mode: 'edit', stage: viewed }); } },
            can.edit && { label: 'Delete', variant: 'destructive', onClick: () => { setViewing(null); setDeleting(viewed); } },
          ]} />
      )}
      <StageFormDialog target={form} onClose={() => setForm(null)} />
      <DeleteConfirmationDialog open={!!deleting} recordLabel={usage.data?.record_label ?? deleting?.name ?? ''}
        loading={usage.isPending} busy={removeStage.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
