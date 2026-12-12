import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useRecruitmentList, useRecruitmentListMutations, type RecruitmentList } from '@/hooks/queries/recruitment/useRecruitmentLists';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import type { DataTableColumn } from '@/components/common/DataTable';
import { SettingsFormDialog, SettingsListPanel, type SettingsField, type SettingsValues } from '@/components/common/settings-list';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/utils/date';
import type { NameBody, NameParams, NameRow } from './lookup.types';

interface NameListPanelProps {
  list: RecruitmentList<NameRow, NameBody, NameParams>;
  can: { create: boolean; edit: boolean; delete: boolean };
  title: string;
  /** Singular and plural, lower case ("source", "sources"). */
  noun: string;
  plural: string;
  description: string;
  /** Skill zones keep a description; sources and rejection reasons are only a name. */
  withDescription?: boolean;
  /** Saved column layout key and the prefix of the form's input ids. */
  columnsKey: string;
}

const statusLabel = (row: NameRow) => (row.is_active ? 'Active' : 'Inactive');

/**
 * One recruitment list of unique names (Configuration → Sources / Rejection Reasons, Skill Zone): search, Create, the table with
 * details, edit and delete, and the form (name, optional description, Active switch). The server's message shows when a delete is refused.
 */
export function NameListPanel({ list, can, title, noun, plural, description, withDescription, columnsKey }: NameListPanelProps) {
  useLiveRefresh(LIVE_TOPICS.recruitment, queryKeys.recruitment.all);
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim());
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const rows = useRecruitmentList(list, { search: search || undefined, order });
  const { create, update, remove } = useRecruitmentListMutations(list);
  const [target, setTarget] = useState<'new' | NameRow | null>(null);
  const editing = target && target !== 'new' ? target : undefined;
  const nounTitle = noun.replace(/\b\w/g, (letter) => letter.toUpperCase());

  const fields = useMemo<SettingsField[]>(() => [
    { name: 'name', label: 'Name', type: 'text', required: true, maxLength: withDescription ? 100 : 150, wide: true },
    ...(withDescription ? [{ name: 'description', label: 'Description', type: 'text' as const, maxLength: 1000, wide: true, placeholder: 'What kind of candidates belong here' }] : []),
    { name: 'is_active', label: 'Active', type: 'switch', wide: true, help: `Inactive ${plural} are kept for the history but are not offered for new records.` },
  ], [withDescription, plural]);

  const columns: DataTableColumn<NameRow>[] = [
    ...(withDescription ? [{ key: 'description', header: 'Description', width: 320, text: (row: NameRow) => row.description ?? '-' }] : []),
    { key: 'is_active', header: 'Status', width: 110, text: statusLabel, cell: (row) => <Badge tone={row.is_active ? 'success' : 'neutral'}>{statusLabel(row)}</Badge> },
    { key: 'created_at', header: 'Created', width: 140, text: (row) => formatDate(row.created_at) },
  ];

  const initial = (): SettingsValues => ({ name: editing?.name ?? '', ...(withDescription ? { description: editing?.description ?? '' } : {}), is_active: editing?.is_active ?? true });
  const submit = async (values: SettingsValues) => {
    const body: NameBody = { name: String(values.name).trim(), is_active: Boolean(values.is_active), ...(withDescription ? { description: String(values.description ?? '').trim() || null } : {}) };
    const saved = editing ? await update.mutateAsync({ id: editing.id, body }) : await create.mutateAsync(body);
    toast.success(`${nounTitle} "${saved.name}" ${editing ? 'updated' : 'created'}.`);
  };

  const onDelete = async (ids: number[]) => {
    try {
      for (const id of ids) await remove.mutateAsync(id);
      toast.success(ids.length === 1 ? `${nounTitle} deleted.` : `${ids.length} ${plural} deleted.`);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  return (
    <SettingsListPanel<NameRow>
      look="card" title={title} noun={noun} plural={plural} description={description}
      rows={rows.data ?? []} loading={rows.isPending} error={rows.isError ? (rows.error as Error) : null} onRetry={() => void rows.refetch()}
      search={searchText} onSearch={setSearchText} order={order} onToggleOrder={() => setOrder((previousOrder) => (previousOrder === 'asc' ? 'desc' : 'asc'))}
      primaryColumn={{ key: 'name', header: 'Name', sortKey: 'name', width: 220, text: (row) => row.name }} columns={columns} columnsKey={columnsKey}
      details={{ title: (row) => row.name, fields: (row) => [...(withDescription ? [['Description', row.description ?? '-'] as [string, string]] : []), ['Status', statusLabel(row)], ['Created', formatDate(row.created_at)]] }}
      can={can} onCreate={() => setTarget('new')} onEdit={setTarget} onDelete={onDelete} deleting={remove.isPending}
    >
      <SettingsFormDialog open={!!target} onClose={() => setTarget(null)} resetKey={editing ? String(editing.id) : 'new'} idPrefix={columnsKey.replace(/\./g, '-')}
        title={editing ? `Update ${nounTitle}` : `Create ${nounTitle}`} fields={fields} initialValues={initial()} onSubmit={submit}
        onAddAnother={!editing ? () => ({ name: '', ...(withDescription ? { description: '' } : {}), is_active: true }) : undefined} />
    </SettingsListPanel>
  );
}
