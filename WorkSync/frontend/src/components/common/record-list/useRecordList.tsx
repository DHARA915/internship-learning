import { useMemo, useState, type ReactNode } from 'react';
import { useListValue } from '@/hooks/store/useListValue';
import { useFirstPageOnChange } from '@/hooks/common/useListFilters';
import { SquarePen, Trash2 } from 'lucide-react';
import { useRowSelection } from '@/hooks/common/useRowSelection';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav } from '@/components/common/recordDetail';
import { RowActionButton } from '@/components/common/DataTable';
import { Pagination } from '@/components/common/Pagination';
import { SelectionBar } from '@/components/common/SelectionBar';
import { ActionDialog } from '@/components/common/ActionDialog';
import { DeleteConfirmationDialog, type DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import { BulkActionsMenu } from '@/components/common/BulkActionsMenu';
import { PAGE_SIZES } from '@/constants/app';

/** A list row that has a name (the settings and configuration lists). */
export interface NamedRow { id: number; name: string }

/** What a row's "Details" view shows: a heading (badge, title, subtitle) and label : value pairs. */
export interface RecordDetails<T> {
  badge?: (row: T) => ReactNode;
  title: (row: T) => ReactNode;
  subtitle?: (row: T) => ReactNode;
  fields: (row: T) => [label: string, value: ReactNode][];
}

interface UseRecordListOptions<T extends NamedRow> {
  /** The list's name in the Redux `lists` slice (the same key its search and order use), so the page and page size are still there when the person comes back. */
  listKey: string;
  /** Every row of the list (the hook cuts the pages itself). */
  rows: T[];
  loading: boolean;
  error?: Error | null;
  /** The search text in force (for the empty message and to reopen grouped lists). */
  search: string;
  /** Sort direction in force; a change returns to the first page. */
  order: 'asc' | 'desc';
  /** Singular, for messages ("Are you sure you want to delete this shift?"). */
  noun: string;
  /** Plural, lower case, for messages ("these 3 companies"). Default: noun + "s". */
  plural?: string;
  /** A heading above the description, for a list that sits in a tab (no page title of its own). */
  heading?: string;
  /** One sentence above the list. */
  description?: string;
  can: { create: boolean; edit: boolean; delete: boolean };
  onEdit: (row: T) => void;
  /** Deletes the ids; resolves when done (the caller shows the toast). */
  onDelete: (ids: number[]) => Promise<unknown>;
  deleting: boolean;
  /** When given, the delete confirmation becomes the shared `DeleteConfirmationDialog` (what depends on the rows + three acknowledgements). */
  deleteUsage?: (ids: number[]) => Promise<DeleteUsage>;
  /** Row checkboxes with "Select (N)" and bulk delete (default true with the delete permission). */
  bulkSelect?: boolean;
  /** Clicking a row opens a "Details" view (‹ › between rows, Edit / Delete with permission). */
  details?: RecordDetails<T>;
  /** Rows under group headers (a group would be split by pages, and bulk selection is off). */
  grouped?: boolean;
  /** The list has a Columns chooser (saved per user): it takes room in the Actions column. */
  chooseColumns?: boolean;
}

/**
 * The glue every settings / configuration list shares, so each page only brings its columns, its form dialog and its API calls to the common `ListPage`:
 * pages of 10 / 20 / 50 / 100 rows once the list is longer than 10, "Select (N)" with bulk delete, the delete confirmation (plain, or with what depends on the rows),
 * the row's Edit and Delete icons, and the Details window. Spread `listProps` into `ListPage` and render `dialogs` as its child.
 */
export function useRecordList<T extends NamedRow>(options: UseRecordListOptions<T>) {
  const { rows, loading, error, search, order, noun, can, onEdit, onDelete, deleting, deleteUsage, details } = options;
  const plural = options.plural ?? `${noun.toLowerCase()}s`;
  const selectable = can.delete && !options.grouped && options.bulkSelect !== false;
  const selection = useRowSelection(rows);

  const [confirm, setConfirm] = useState<{ ids: number[]; label: string } | null>(null);
  const [usage, setUsage] = useState<DeleteUsage | null>(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const [viewing, setViewing] = useState<T | null>(null);

  // The rows are all loaded already, so the pages are cut here. A grouped list is never cut, and the footer only shows once the list is longer than the smallest page size.
  const [page, setPage] = useListValue<number>(options.listKey, 'page', 1);
  const [perPage, setPerPage] = useListValue<number>(options.listKey, 'perPage', PAGE_SIZES[0]);
  const paged = !options.grouped;
  const lastPage = Math.max(1, Math.ceil(rows.length / perPage));
  const currentPage = Math.min(page, lastPage);
  const visibleRows = useMemo(() => (paged ? rows.slice((currentPage - 1) * perPage, currentPage * perPage) : rows), [paged, rows, currentPage, perPage]);
  useFirstPageOnChange(setPage, `${search}|${order}`);

  const openConfirm = (ids: number[], label: string) => {
    setConfirm({ ids, label });
    if (!deleteUsage) return;
    setUsage(null);
    setUsageLoading(true);
    deleteUsage(ids).then(setUsage).finally(() => setUsageLoading(false));
  };
  const askDelete = (row: T) => openConfirm([row.id], `this ${noun.toLowerCase()}`);
  const runDelete = () => confirm && onDelete(confirm.ids).then(() => {
    selection.clear();
    if (viewing && confirm.ids.includes(viewing.id)) setViewing(null);
  }).finally(() => setConfirm(null));

  // ‹ › follow the listed order; keep the shown row fresh after an edit.
  const shown = viewing ? (rows.find((row) => row.id === viewing.id) ?? viewing) : null;

  const rowActions = can.edit || can.delete ? (row: T) => (
    <>
      {can.edit && <RowActionButton label={`Edit ${row.name}`} onClick={() => onEdit(row)}><SquarePen /></RowActionButton>}
      {can.delete && <RowActionButton tone="danger" label={`Delete ${row.name}`} onClick={() => askDelete(row)}><Trash2 /></RowActionButton>}
    </>
  ) : undefined;
  const actionIcons = (can.edit ? 1 : 0) + (can.delete ? 1 : 0);

  const selectionBar = selectable && rows.length > 0 ? (
    <SelectionBar total={rows.length} selected={selection.picked.length} onSelectAll={selection.toggleAll} onClear={selection.clear} />
  ) : undefined;
  // The bulk delete is in the Actions menu after Filter, like every other list.
  const toolbar = selectable && rows.length > 0 ? (
    <BulkActionsMenu actions={[{
      label: 'Delete', icon: <Trash2 className="size-4" />, tone: 'danger', disabled: !selection.picked.length,
      onSelect: () => openConfirm(selection.picked, selection.picked.length === 1 ? `the selected ${noun.toLowerCase()}` : `these ${selection.picked.length} ${plural}`),
    }]} />
  ) : undefined;

  const pagination = paged && !loading && !error && rows.length > PAGE_SIZES[0]
    ? <Pagination page={currentPage} perPage={perPage} total={rows.length} onPage={setPage} onPerPage={(count) => { setPerPage(count); setPage(1); }} />
    : undefined;

  const dialogs = (
    <>
      {details && shown && (
        <RecordDetailDialog title="Details" layout="inline" actionsLayout="row" onClose={() => setViewing(null)}
          nav={detailNav(rows, shown, (id) => setViewing(rows.find((row) => row.id === id) ?? null))}
          heading={{ badge: details.badge?.(shown), title: details.title(shown), subtitle: details.subtitle?.(shown) }}
          facts={details.fields(shown).map(([label, value]) => ({ label, value }))}
          actions={!can.edit && !can.delete ? undefined : [
            can.edit && { label: 'Edit', icon: <SquarePen className="size-3.5" />, variant: 'secondary', onClick: () => { setViewing(null); onEdit(shown); } },
            can.delete && { label: 'Delete', icon: <Trash2 className="size-3.5" />, variant: 'destructive', onClick: () => askDelete(shown) },
          ]} />
      )}
      {deleteUsage ? (
        <DeleteConfirmationDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)} busy={deleting}
          loading={usageLoading} recordLabel={usage?.record_label ?? confirm?.label ?? ''} blocked={usage?.blocked ?? []} related={usage?.related ?? []}
          blockedHint={usage?.blocked_hint} onConfirm={() => void runDelete()} />
      ) : (
        <ActionDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)} busy={deleting}
          message={confirm ? `Are you sure you want to delete ${confirm.label}? This cannot be undone.` : ''} confirmLabel="Delete" onConfirm={() => void runDelete()} />
      )}
    </>
  );

  return {
    /** Props for `ListPage`: the visible rows, row actions, bulk selection, paging, the heading and description strip and the empty message. */
    listProps: {
      rows: visibleRows,
      rowActions,
      // Room for the edit / delete icons and, with a Columns chooser, its button.
      actionsWidth: rowActions ? 36 * actionIcons + (options.chooseColumns ? 80 : 40) : options.chooseColumns ? 120 : undefined,
      onRowClick: details ? setViewing : undefined,
      selection: selectable ? { selected: selection.selected, onToggle: selection.toggle, onTogglePage: selection.toggleAll, label: (row: T) => row.name } : undefined,
      selectionBar,
      toolbar,
      pagination,
      summary: options.heading || options.description ? (
        <div className="mb-3">
          {options.heading && <h2 className="text-[15px] font-semibold">{options.heading}</h2>}
          {options.description && <p className="mt-1 text-xs text-muted-foreground">{options.description}</p>}
        </div>
      ) : undefined,
      emptyTitle: search ? `No ${plural} match "${search}"` : 'No records available at the moment',
      expandAll: !!search,
    },
    dialogs,
  };
}
