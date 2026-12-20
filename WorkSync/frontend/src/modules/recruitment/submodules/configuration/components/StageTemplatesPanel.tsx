import { useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useRecruitmentList, useRecruitmentListMutations } from '@/hooks/queries/recruitment/useRecruitmentLists';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton, type DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { stageTemplateService } from '../services/recruitmentConfig.service';
import { STAGE_TYPE_LABEL } from '../constants/stageTypes';
import { stageTemplateList } from '../constants/configLists';
import { StageTemplateFormDialog } from './StageTemplateFormDialog';
import type { StageTemplate } from '../types/recruitmentConfig.types';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'recruitment.stage-templates';

const ORDER_COLUMN: DataTableColumn<StageTemplate> = { key: 'sequence', header: 'Order', width: 90, text: (stage) => String(stage.sequence) };
const TYPE_COLUMN: DataTableColumn<StageTemplate> = { key: 'stage_type', header: 'Type', width: 140, text: (stage) => STAGE_TYPE_LABEL[stage.stage_type] };

/** Recruitment → Configuration → Stage Templates: the standard stages a new recruitment starts from, in order (drag a row to reorder, as in a recruitment's own Pipeline Stages). */
export function StageTemplatesPanel({ can }: { can: { create: boolean; edit: boolean; delete: boolean } }) {
  useLiveRefresh(LIVE_TOPICS.recruitment, queryKeys.recruitment.all);
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim());
  const list = useRecruitmentList(stageTemplateList, { search: search || undefined });
  const rows = list.data ?? [];
  const { remove } = useRecruitmentListMutations(stageTemplateList);
  const [target, setTarget] = useState<'new' | StageTemplate | null>(null);
  const [deleting, setDeleting] = useState<StageTemplate | null>(null);

  const reorder = (orderedIds: (string | number)[]) => {
    stageTemplateService.reorder(orderedIds.map(Number)).then(() => void list.refetch()).catch((error: Error) => toast.error(error.message));
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await remove.mutateAsync(deleting.id);
      toast.success(`Stage "${deleting.name}" deleted.`);
      setDeleting(null);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <ListPage<StageTemplate>
      title="Stage Templates"
      searchText={searchText} onSearch={setSearchText} searchPlaceholder="Search stages"
      onCreate={can.create ? () => setTarget('new') : undefined}
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={ORDER_COLUMN} columns={[{ key: 'name', header: 'Stage', width: 240, text: (stage) => stage.name }, TYPE_COLUMN]}
      onReorderRows={can.edit ? reorder : undefined}
      emptyTitle="No stage templates yet."
      rowActions={can.edit || can.delete ? (stage) => (
        <>
          {can.edit && <RowActionButton label={`Edit ${stage.name}`} onClick={() => setTarget(stage)}><SquarePen /></RowActionButton>}
          {can.delete && <RowActionButton tone="danger" label={`Delete ${stage.name}`} onClick={() => setDeleting(stage)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
    >
      <StageTemplateFormDialog target={target} onClose={() => setTarget(null)} />
      <ActionDialog open={!!deleting} message={`Are you sure you want to delete "${deleting?.name}"? This cannot be undone.`}
        confirmLabel="Delete" tone="danger" busy={remove.isPending} onConfirm={() => void confirmDelete()} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
