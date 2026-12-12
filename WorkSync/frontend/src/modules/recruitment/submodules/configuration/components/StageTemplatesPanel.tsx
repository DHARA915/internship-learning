import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useRecruitmentList, useRecruitmentListMutations } from '@/hooks/queries/recruitment/useRecruitmentLists';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import type { DataTableColumn } from '@/components/common/DataTable';
import { SettingsFormDialog, SettingsListPanel, type SettingsField, type SettingsValues } from '@/components/common/settings-list';
import { formatDate } from '@/utils/date';
import { STAGE_TYPE_LABEL, STAGE_TYPE_OPTIONS } from '../constants/stageTypes';
import { stageTemplateList } from '../constants/configLists';
import type { StageTemplate, StageTemplateBody, StageType } from '../types/recruitmentConfig.types';

const FIELDS: SettingsField[] = [
  { name: 'name', label: 'Stage Name', type: 'text', required: true, maxLength: 100, placeholder: 'Screening' },
  { name: 'stage_type', label: 'Stage Type', type: 'select', required: true, options: STAGE_TYPE_OPTIONS },
  { name: 'sequence', label: 'Order', type: 'number', help: 'Where the stage sits in a new recruitment (1 is first). Leave empty to add it last.', placeholder: 'Last' },
];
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
  const { create, update, remove } = useRecruitmentListMutations(stageTemplateList);
  const [target, setTarget] = useState<'new' | StageTemplate | null>(null);
  const editing = target && target !== 'new' ? target : undefined;

  const submit = async (values: SettingsValues) => {
    const sequence = String(values.sequence ?? '').trim();
    const body: StageTemplateBody = { name: String(values.name).trim(), stage_type: values.stage_type as StageType, sequence: sequence ? Number(sequence) : null };
    const saved = editing ? await update.mutateAsync({ id: editing.id, body }) : await create.mutateAsync(body);
    toast.success(`Stage "${saved.name}" ${editing ? 'updated' : 'created'}.`);
  };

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
      <SettingsFormDialog open={!!target} onClose={() => setTarget(null)} resetKey={editing ? String(editing.id) : 'new'} idPrefix="stage-template"
        title={editing ? 'Update Stage Template' : 'Create Stage Template'} fields={FIELDS}
        initialValues={{ name: editing?.name ?? '', stage_type: editing?.stage_type ?? '', sequence: editing ? String(editing.sequence) : '' }}
        onSubmit={submit} onAddAnother={!editing ? () => ({ name: '', stage_type: '', sequence: '' }) : undefined} />
    </SettingsListPanel>
  );
}
