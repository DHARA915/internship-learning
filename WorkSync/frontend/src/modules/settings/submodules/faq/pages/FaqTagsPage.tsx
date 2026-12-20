import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useFaqMutations, useFaqTagList } from '@/hooks/queries/employee/useFaq';
import type { DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { useRecordList } from '@/components/common/record-list';
import { FaqTagFormDialog, faqService, type FaqTag } from '@/modules/employee';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'settings.faq-tags';

const TITLE_COLUMN: DataTableColumn<FaqTag> = { key: 'name', header: 'Title', sortKey: 'name', width: 260, text: (faqTag) => faqTag.name };
const COLUMNS: DataTableColumn<FaqTag>[] = [{
  key: 'color', header: 'Color', width: 260, text: (faqTag) => faqTag.color,
  cell: (faqTag) => <span className="inline-block size-6 rounded-full align-middle" style={{ backgroundColor: faqTag.color }} aria-label={faqTag.color} title={faqTag.color} />,
}];

/**
 * Settings → Employee → FAQ Tags (Horilla Tickets → Configuration → Ticket Tags): search, Create, and a Title / Color
 * table with edit and delete. Deleting a tag takes it off every FAQ that had it, so the delete confirmation shows
 * which FAQs that is first.
 */
export default function FaqTagsPage() {
  const { can } = usePermission();
  const allowed = { create: can(P.faq.create), edit: can(P.faq.edit), delete: can(P.faq.delete) };

  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim());
  const [order, setOrder] = useListValue<'asc' | 'desc'>(LIST_KEY, 'order', 'asc');
  const list = useFaqTagList({ search: search || undefined, order });
  const rows = useMemo(() => list.data ?? [], [list.data]);
  const { removeTag } = useFaqMutations();
  const [target, setTarget] = useState<'new' | FaqTag | null>(null);

  const onDelete = async (ids: number[]) => {
    try {
      for (const id of ids) await removeTag.mutateAsync(id);
      toast.success('Tag deleted successfully.');
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const records = useRecordList<FaqTag>({
    listKey: LIST_KEY,
    rows, loading: list.isPending, error: list.isError ? (list.error as Error) : null, search, order, noun: 'Tag', plural: 'tags', description: 'Create tags for classifying FAQs.',
    can: allowed, onEdit: setTarget, onDelete, deleting: removeTag.isPending, bulkSelect: false, deleteUsage: ([id]) => faqService.tagUsage(id!),
  });

  return (
    <ListPage<FaqTag>
      title="FAQ Tags" {...records.listProps}
      searchText={searchText} onSearch={setSearchText} createLabel="Create" onCreate={allowed.create ? () => setTarget('new') : undefined}
      loading={list.isPending} error={list.isError ? (list.error as Error) : null} onRetry={() => void list.refetch()}
      primaryColumn={TITLE_COLUMN} columns={COLUMNS}
      sort={{ key: 'name', order }} onSort={() => setOrder((previousOrder) => (previousOrder === 'asc' ? 'desc' : 'asc'))}
    >
      {records.dialogs}
      <FaqTagFormDialog target={target} onClose={() => setTarget(null)} allowAddAnother />
    </ListPage>
  );
}
