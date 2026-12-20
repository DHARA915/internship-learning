import { useState } from 'react';
import { toast } from 'sonner';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useRecruitmentList, useRecruitmentListMutations, type RecruitmentList } from '@/hooks/queries/recruitment/useRecruitmentLists';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import type { DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { useRecordList } from '@/components/common/record-list';
import { statusToggleColumn } from '@/components/common/statusToggleColumn';
import { formatDate } from '@/utils/date';
import { NameFormDialog } from './NameFormDialog';
import type { NameBody, NameParams, NameRow } from './lookup.types';
import { useListValue } from '@/hooks/store/useListValue';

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
  /** Inside a tab of another page (Configuration): no page title of its own, the title shows above the description. */
  embedded?: boolean;
}

const statusLabel = (row: NameRow) => (row.is_active ? 'Active' : 'Inactive');

/**
 * One recruitment list of unique names (Configuration → Sources / Rejection Reasons, Skill Zone): search, Create, the table with
 * details, edit and delete, the Active / Inactive switch in the Status column, and the form (name, optional description, Active switch). The server's message shows when a delete is refused.
 * An inactive one is no longer offered for new records; the candidates that already have it keep it.
 */
export function NameListPanel({ list, can, title, noun, plural, description, withDescription, columnsKey, embedded }: NameListPanelProps) {
  const listKey = `recruitment.${columnsKey}`;
  const [searchText, setSearchText] = useListValue<string>(listKey, 'search', '');
  const search = useDebounce(searchText.trim());
  const [order, setOrder] = useListValue<'asc' | 'desc'>(listKey, 'order', 'asc');
  const rows = useRecruitmentList(list, { search: search || undefined, order });
  const { update, remove } = useRecruitmentListMutations(list);
  const [target, setTarget] = useState<'new' | NameRow | null>(null);
  const nounTitle = noun.replace(/\b\w/g, (letter) => letter.toUpperCase());

  const columns: DataTableColumn<NameRow>[] = [
    ...(withDescription ? [{ key: 'description', header: 'Description', width: 320, text: (row: NameRow) => row.description ?? '-' }] : []),
    statusToggleColumn<NameRow>({
      canEdit: can.edit, busy: update.isPending, nameOf: (row) => row.name,
      onChange: (row, isActive) => update.mutate({ id: row.id, body: { name: row.name, is_active: isActive, ...(withDescription ? { description: row.description ?? null } : {}) } }, {
        onSuccess: () => toast.success(isActive ? `${nounTitle} made active.` : `${nounTitle} made inactive: it is no longer offered for new records, and what already has it keeps it.`),
        onError: (error) => toast.error(error.message),
      }),
    }),
    { key: 'created_at', header: 'Created', width: 140, text: (row) => formatDate(row.created_at) },
  ];

  const onDelete = async (ids: number[]) => {
    try {
      for (const id of ids) await remove.mutateAsync(id);
      toast.success(ids.length === 1 ? `${nounTitle} deleted.` : `${ids.length} ${plural} deleted.`);
    } catch (error) {
      toast.error((error as Error).message);
    }
  };

  const records = useRecordList<NameRow>({
    listKey: listKey,
    rows: rows.data ?? [], loading: rows.isPending, error: rows.isError ? (rows.error as Error) : null, search, order, noun, plural, description, heading: embedded ? title : undefined,
    can, onEdit: setTarget, onDelete, deleting: remove.isPending, chooseColumns: true,
    details: { title: (row) => row.name, fields: (row) => [...(withDescription ? [['Description', row.description ?? '-'] as [string, string]] : []), ['Status', statusLabel(row)], ['Created', formatDate(row.created_at)]] },
  });

  return (
    <ListPage<NameRow>
      title={title} embedded={embedded} live={{ topic: LIVE_TOPICS.recruitment, queryKey: queryKeys.recruitment.all }} {...records.listProps}
      searchText={searchText} onSearch={setSearchText} createLabel="Create" onCreate={can.create ? () => setTarget('new') : undefined}
      loading={rows.isPending} error={rows.isError ? (rows.error as Error) : null} onRetry={() => void rows.refetch()}
      primaryColumn={{ key: 'name', header: 'Name', sortKey: 'name', width: 220, text: (row) => row.name }} columns={columns} columnsKey={columnsKey}
      sort={{ key: 'name', order }} onSort={() => setOrder((previousOrder) => (previousOrder === 'asc' ? 'desc' : 'asc'))}
    >
      {records.dialogs}
      <NameFormDialog list={list} target={target} onClose={() => setTarget(null)} nounTitle={nounTitle} plural={plural} withDescription={withDescription} />
    </ListPage>
  );
}
