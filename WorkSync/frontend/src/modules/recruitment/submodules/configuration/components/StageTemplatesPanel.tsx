import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useRecruitmentList, useRecruitmentListMutations } from '@/hooks/queries/recruitment/useRecruitmentLists';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import type { DataTableColumn } from '@/components/common/DataTable';
import { SettingsListPanel } from '@/components/common/settings-list';
import { formatDate } from '@/utils/date';
import { STAGE_TYPE_LABEL } from '../constants/stageTypes';
import { stageTemplateList } from '../constants/configLists';
import { StageTemplateFormDialog } from './StageTemplateFormDialog';
import type { StageTemplate } from '../types/recruitmentConfig.types';

const ORDER_COLUMN: DataTableColumn<StageTemplate> = { key: 'sequence', header: 'Order', sortKey: 'sequence', width: 90, text: (stage) => String(stage.sequence) };
const COLUMNS: DataTableColumn<StageTemplate>[] = [
  { key: 'name', header: 'Stage', width: 240, text: (stage) => stage.name },
  { key: 'stage_type', header: 'Type', width: 140, text: (stage) => STAGE_TYPE_LABEL[stage.stage_type] },
  { key: 'created_at', header: 'Created', width: 140, text: (stage) => formatDate(stage.created_at) },
];

/** Recruitment → Configuration → Stage Templates: the standard stages a new recruitment starts from, in order (Applied, Screening, Interview ...). */
export function StageTemplatesPanel({ can }: { can: { create: boolean; edit: boolean; delete: boolean } }) {
  useLiveRefresh(LIVE_TOPICS.recruitment, queryKeys.recruitment.all);
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim());
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const list = useRecruitmentList(stageTemplateList, { search: search || undefined });
  // The server lists stages in order; the Order column flips that.
  const rows = useMemo(() => (order === 'asc' ? list.data ?? [] : [...(list.data ?? [])].reverse()), [list.data, order]);
  const { remove } = useRecruitmentListMutations(stageTemplateList);
  const [target, setTarget] = useState<'new' | StageTemplate | null>(null);

  const onDelete = async (ids: number[]) => {
    try {
      for (const id of ids) await remove.mutateAsync(id);
      toast.success(ids.length === 1 ? 'Stage deleted.' : `${ids.length} stages deleted.`);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <SettingsListPanel<StageTemplate>
      look="card" title="Stage Templates" noun="stage" plural="stages" description="The standard stages a new recruitment starts from, in the order a candidate moves through them."
      rows={rows} loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      search={searchText} onSearch={setSearchText} order={order} onToggleOrder={() => setOrder((previousOrder) => (previousOrder === 'asc' ? 'desc' : 'asc'))}
      primaryColumn={ORDER_COLUMN} columns={COLUMNS} columnsKey="recruitment.stage-templates"
      details={{ title: (stage) => stage.name, fields: (stage) => [['Order', String(stage.sequence)], ['Type', STAGE_TYPE_LABEL[stage.stage_type]], ['Created', formatDate(stage.created_at)]] }}
      can={can} onCreate={() => setTarget('new')} onEdit={setTarget} onDelete={onDelete} deleting={remove.isPending}
    >
      <StageTemplateFormDialog target={target} onClose={() => setTarget(null)} />
    </SettingsListPanel>
  );
}
