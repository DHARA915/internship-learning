import { useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { useStageUsage } from '@/hooks/queries/recruitment/useRecruitments';
import { ActionDialog } from '@/components/common/ActionDialog';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { RowActionButton, type DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { Badge } from '@/components/ui/badge';
import { STAGE_TYPE_LABEL } from '../../configuration/constants/stageTypes';
import { draftFromBody } from '../constants/recruitment.stageDrafts';
import type { StageDraftValues } from '../schemas/recruitment.schema';
import type { RecruitmentStage, RecruitmentStageBody } from '../types/recruitment.types';
import { StageFormDialog, type StageFormTarget } from './StageFormDialog';

interface StageRow { id: number; order: number; draft: StageDraftValues }

const ORDER_COLUMN: DataTableColumn<StageRow> = { key: 'order', header: 'Order', width: 80, text: (row) => String(row.order) };
const NAME_COLUMN: DataTableColumn<StageRow> = { key: 'name', header: 'Stage Name', width: 260, text: (row) => row.draft.name };
const TYPE_COLUMN: DataTableColumn<StageRow> = {
  key: 'stage_type', header: 'Type', width: 140, text: (row) => STAGE_TYPE_LABEL[row.draft.stage_type as RecruitmentStage['stage_type']] ?? row.draft.stage_type,
  cell: (row) => <Badge tone="info">{STAGE_TYPE_LABEL[row.draft.stage_type as RecruitmentStage['stage_type']] ?? row.draft.stage_type}</Badge>,
};

/** The stage dialog works on whole stages; a stage that is not saved yet has no id, so it is shown to the dialog with id 0. */
const asStage = (draft: StageDraftValues): RecruitmentStage => ({
  id: draft.id ?? 0, recruitment_id: 0, name: draft.name, stage_type: draft.stage_type as RecruitmentStage['stage_type'], sequence: 0, manager_ids: draft.manager_ids, created_at: '',
});

interface Props {
  value: StageDraftValues[];
  onChange: (stages: StageDraftValues[]) => void;
  loading?: boolean;
  /** Why the pipeline cannot be saved yet (shown under the list). */
  error?: string;
}

/**
 * The pipeline written inside the Open / Update Recruitment form: add a stage, edit one, drag them into order, remove one. Nothing is sent from here; the stages
 * are saved together with the recruitment. A stage the recruitment already has asks what removing it would affect (candidates in it block it).
 */
export function RecruitmentStagesEditor({ value, onChange, loading, error }: Props) {
  const [form, setForm] = useState<StageFormTarget>(null);
  const [editingUid, setEditingUid] = useState<number | null>(null);
  const [removing, setRemoving] = useState<StageDraftValues | null>(null);
  const usage = useStageUsage(removing?.id ?? null);
  const rows: StageRow[] = value.map((draft, index) => ({ id: draft.uid, order: index + 1, draft }));

  const openCreate = () => { setEditingUid(null); setForm({ mode: 'create', recruitmentId: 0 }); };
  const openEdit = (row: StageRow) => { setEditingUid(row.id); setForm({ mode: 'edit', stage: asStage(row.draft) }); };
  const save = (body: RecruitmentStageBody) => {
    if (editingUid) onChange(value.map((draft) => (draft.uid === editingUid ? draftFromBody(body, draft) : draft)));
    else onChange([...value, draftFromBody(body)]);
  };
  const reorder = (orderedUids: (string | number)[]) => {
    const byUid = new Map(value.map((draft) => [draft.uid, draft]));
    onChange(orderedUids.flatMap((uid) => byUid.get(Number(uid)) ?? []));
  };
  const remove = () => {
    if (removing) onChange(value.filter((draft) => draft.uid !== removing.uid));
    setRemoving(null);
  };

  return (
    <div>
      <ListPage<StageRow>
        title="Pipeline Stages" embedded
        summary={<h3 className="mb-2 text-sm font-semibold">Pipeline Stages ({rows.length})</h3>}
        createLabel="Add Stage" onCreate={openCreate}
        rows={rows} loading={!!loading} primaryColumn={ORDER_COLUMN} columns={[NAME_COLUMN, TYPE_COLUMN]} onRowClick={openEdit} onReorderRows={reorder}
        emptyTitle="No stages yet. Add the first one: an Initial stage is where every new candidate starts."
        rowActions={(row) => (
          <>
            <RowActionButton label={`Edit ${row.draft.name}`} onClick={() => openEdit(row)}><SquarePen /></RowActionButton>
            <RowActionButton tone="danger" label={`Remove ${row.draft.name}`} onClick={() => setRemoving(row.draft)}><Trash2 /></RowActionButton>
          </>
        )}
      >
        <StageFormDialog target={form} onClose={() => setForm(null)} onSave={save} />
        {removing?.id ? (
          <DeleteConfirmationDialog open recordLabel={usage.data?.record_label ?? removing.name} loading={usage.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
            blockedHint={usage.data?.blocked_hint} onConfirm={remove} onOpenChange={(open) => !open && setRemoving(null)} />
        ) : (
          <ActionDialog open={!!removing} confirmLabel="Remove" onConfirm={remove} onOpenChange={(open) => !open && setRemoving(null)}
            message={removing ? `Remove the stage "${removing.name}" from this pipeline?` : ''} />
        )}
      </ListPage>
      {error && <p role="alert" className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}
