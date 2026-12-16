import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColumnLayout } from '@/hooks/common/useColumnLayout';
import { useRowSelection } from '@/hooks/common/useRowSelection';
import { SquarePen, SquarePlus, Trash2 } from 'lucide-react';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav } from '@/components/common/recordDetail';
import { DataTable, RowActionButton, rowActionsEmpty, type DataTableColumn, type SortOrder } from '@/components/common/DataTable';
import { FormField } from '@/components/common/form-field';
import { GroupedList, type ListGroup } from '@/components/common/GroupedList';
import { PageLoader } from '@/components/common/PageLoader';
import { EmptyState } from '@/components/common/EmptyState';
import { Pagination } from '@/components/common/Pagination';
import { PAGE_SIZES } from '@/constants/app';
import { SelectionBar } from '@/components/common/SelectionBar';
import { ColumnChooser } from '@/components/common/ColumnChooser';
import { Button } from '@/components/ui/button';
import { ActionDialog } from '@/components/common/ActionDialog';
import { DeleteConfirmationDialog, type DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import { cn } from '@/lib/cn';

export interface SettingsRow { id: number; name: string }

/** What a list row's "Details" view shows: a heading (badge, title, subtitle) and label : value pairs. */
export interface SettingsDetails<T> {
  badge?: (row: T) => ReactNode;
  title: (row: T) => ReactNode;
  subtitle?: (row: T) => ReactNode;
  fields: (row: T) => [label: string, value: ReactNode][];
}

interface SettingsListPanelProps<T extends SettingsRow> {
  title: string;
  /** Singular, for messages ("Are you sure you want to delete this shift?"). */
  noun: string;
  /** Plural, lower case, for messages ("these 3 companies"). Default: noun + "s". */
  plural?: string;
  /**
   * `bar` (default): Horilla Employee → Configuration, a bordered panel with a grey bar holding title, search and Create.
   * `card`: Horilla Settings pages, a white card with the title row on top.
   */
  look?: 'bar' | 'card';
  description: string;
  rows: T[];
  loading: boolean;
  error?: Error | null;
  onRetry?: () => void;
  search: string;
  onSearch: (text: string) => void;
  order: SortOrder;
  onToggleOrder: () => void;
  /** First column (sortable by name). */
  primaryColumn: DataTableColumn<T>;
  columns?: DataTableColumn<T>[];
  /** Rows under collapsible group headers (e.g. schedules under their shift); no bulk select then, as in Horilla. */
  groupBy?: (row: T) => ListGroup;
  /** How groups show: `table` (default) keeps every column; `list` is the one-column GroupedList (Settings → Job Positions). */
  groupStyle?: 'table' | 'list';
  can: { create: boolean; edit: boolean; delete: boolean };
  /** Row checkboxes with "Select (N)" and bulk delete (default true with the delete permission). */
  bulkSelect?: boolean;
  onCreate: () => void;
  onEdit: (row: T) => void;
  /** Deletes the ids; resolves when done (the caller shows the toast). */
  onDelete: (ids: number[]) => Promise<unknown>;
  deleting: boolean;
  /**
   * What deleting these ids would take with it: when given, the confirmation becomes the shared `DeleteConfirmationDialog`
   * (dependency breakdown + three acknowledgements) instead of the plain "Are you sure?" `ActionDialog`. Omit it for an
   * ordinary delete with nothing to show first.
   */
  deleteUsage?: (ids: number[]) => Promise<DeleteUsage>;
  /** Shows the "Columns — show, hide, or reorder" chooser; the choice is saved for the signed-in user under this preference key. */
  columnsKey?: string;
  /** Clicking a row opens a "Details" view (‹ › between rows, Edit / Delete with permission). */
  details?: SettingsDetails<T>;
  /** Extra content under the list (e.g. the form dialog). */
  children?: ReactNode;
}

const LOOK = {
  bar: {
    root: 'overflow-hidden rounded-md border border-border', head: 'bg-muted px-3 py-3 sm:px-4', title: 'text-[15px]',
    body: 'p-2 sm:px-2.5', description: 'mx-1 mb-2 mt-1 text-text-soft', selection: 'mx-1 mb-3',
  },
  card: {
    root: 'rounded-xl bg-card p-4 shadow-card sm:p-5', head: 'mb-1', title: 'text-[17px]',
    body: '', description: 'mb-4 text-muted-foreground', selection: 'mb-3',
  },
} as const;

/**
 * One settings list (Horilla Employee → Configuration and Settings → Organization): title, search and Create,
 * the description, "Select (N)" with bulk delete, the table (optionally grouped) with edit / delete per row,
 * the optional Columns chooser, pages of 10/20/50/100 rows once the list is longer than 10 (not for grouped lists) and the delete confirmation.
 * Buttons appear only with the matching permission.
 */
export function SettingsListPanel<T extends SettingsRow>(settingsListPanelProps: SettingsListPanelProps<T>) {
  const [confirm, setConfirm] = useState<{ ids: number[]; label: string } | null>(null);
  const [usage, setUsage] = useState<DeleteUsage | null>(null);
  const [usageLoading, setUsageLoading] = useState(false);
  const plural = settingsListPanelProps.plural ?? `${settingsListPanelProps.noun.toLowerCase()}s`;
  const look = LOOK[settingsListPanelProps.look ?? 'bar'];
  const selectable = settingsListPanelProps.can.delete && !settingsListPanelProps.groupBy && settingsListPanelProps.bulkSelect !== false;
  const sel = useRowSelection(settingsListPanelProps.rows);

  // The rows are all loaded already, so the pages are cut here. A grouped list is never cut (a group would be split across pages), and the footer
  // only shows once the list is longer than the smallest page size.
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState<number>(PAGE_SIZES[0]);
  const paged = !settingsListPanelProps.groupBy;
  const lastPage = Math.max(1, Math.ceil(settingsListPanelProps.rows.length / perPage));
  const currentPage = Math.min(page, lastPage);
  const visibleRows = paged ? settingsListPanelProps.rows.slice((currentPage - 1) * perPage, currentPage * perPage) : settingsListPanelProps.rows;
  useEffect(() => setPage(1), [settingsListPanelProps.search, settingsListPanelProps.order]);

  const layout = useColumnLayout(settingsListPanelProps.columns ?? [], settingsListPanelProps.columnsKey);
  const columns = settingsListPanelProps.columnsKey ? layout.columns : (settingsListPanelProps.columns ?? []);


  const runDelete = () => confirm && settingsListPanelProps.onDelete(confirm.ids).then(() => {
    sel.clear();
    if (viewing && confirm.ids.includes(viewing.id)) setViewing(null);
  }).finally(() => setConfirm(null));

  const openConfirm = (ids: number[], label: string) => {
    setConfirm({ ids, label });
    if (!settingsListPanelProps.deleteUsage) return;
    setUsage(null);
    setUsageLoading(true);
    settingsListPanelProps.deleteUsage(ids).then(setUsage).finally(() => setUsageLoading(false));
  };

  const [viewing, setViewing] = useState<T | null>(null);
  // ‹ › follow the listed order (grouped rows sit under their group, groups in order of first appearance).
  const listed = useMemo(() => {
    if (!settingsListPanelProps.groupBy) return settingsListPanelProps.rows;
    const keys = [...new Set(settingsListPanelProps.rows.map((row) => settingsListPanelProps.groupBy!(row).key))];
    return keys.flatMap((currentKeys) => settingsListPanelProps.rows.filter((row) => settingsListPanelProps.groupBy!(row).key === currentKeys));
  }, [settingsListPanelProps.rows, settingsListPanelProps.groupBy]);
  // Keep the shown row fresh after an edit.
  const shown = viewing ? (settingsListPanelProps.rows.find((row) => row.id === viewing.id) ?? viewing) : null;
  const askDelete = (row: T) => openConfirm([row.id], `this ${settingsListPanelProps.noun.toLowerCase()}`);

  const actions = settingsListPanelProps.can.edit || settingsListPanelProps.can.delete ? (row: T) => (
    <>
      {settingsListPanelProps.can.edit && <RowActionButton label={`Edit ${row.name}`} onClick={() => settingsListPanelProps.onEdit(row)}><SquarePen /></RowActionButton>}
      {settingsListPanelProps.can.delete && <RowActionButton tone="danger" label={`Delete ${row.name}`} onClick={() => askDelete(row)}><Trash2 /></RowActionButton>}
    </>
  ) : undefined;
  // The Actions column hides itself while no row has an action; the chooser lists it (when the list has edit / delete) so the person can show or hide it.
  const actionsShown = layout.actionsShown ?? !rowActionsEmpty(visibleRows, actions);
  const chooser = settingsListPanelProps.columnsKey && (
    <ColumnChooser {...layout.chooser} locked={settingsListPanelProps.primaryColumn} actions={actions ? { shown: actionsShown, onChange: layout.setActionsShown } : undefined} />
  );
  const empty = <EmptyState title={settingsListPanelProps.search ? `No ${plural} match "${settingsListPanelProps.search}"` : 'No records available at the moment'} />;

  const table = settingsListPanelProps.groupBy && settingsListPanelProps.groupStyle === 'list' ? (
    settingsListPanelProps.loading ? <PageLoader inline /> : settingsListPanelProps.rows.length
      ? <GroupedList items={settingsListPanelProps.rows} groupBy={settingsListPanelProps.groupBy} itemLabel={(row) => row.name} header={settingsListPanelProps.noun} actions={actions} expandAll={!!settingsListPanelProps.search} />
      : empty
  ) : (
    <DataTable<T>
      rows={visibleRows}
      loading={settingsListPanelProps.loading}
      empty={empty}
      primaryColumn={settingsListPanelProps.primaryColumn}
      columns={columns}
      actionsHeader={chooser || undefined}
      sort={{ key: settingsListPanelProps.primaryColumn.sortKey ?? 'name', order: settingsListPanelProps.order }}
      onSort={settingsListPanelProps.onToggleOrder}
      selection={selectable ? { selected: sel.selected, onToggle: sel.toggle, onTogglePage: sel.toggleAll, label: (row) => row.name } : undefined}
      rowActions={actions ?? (chooser ? () => null : undefined)}
      actionsShown={actions ? actionsShown : undefined}
      actionsWidth={actions ? 36 * ((settingsListPanelProps.can.edit ? 1 : 0) + (settingsListPanelProps.can.delete ? 1 : 0)) + (chooser ? 80 : 40) : chooser ? 120 : undefined}
      groupBy={settingsListPanelProps.groupBy}
      expandAll={!!settingsListPanelProps.search}
      onRowClick={settingsListPanelProps.details ? setViewing : undefined}
      maxHeight={settingsListPanelProps.look === 'card' ? undefined : 'calc(100dvh - 330px)'}
    />
  );

  return (
    <section aria-label={settingsListPanelProps.title} className={look.root}>
      <div className={cn('flex flex-wrap items-center justify-between gap-3', look.head)}>
        <h2 className={cn('font-semibold', look.title)}>{settingsListPanelProps.title}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <FormField type="search" name="search" value={settingsListPanelProps.search} onChange={settingsListPanelProps.onSearch} />
          {settingsListPanelProps.can.create && <Button onClick={settingsListPanelProps.onCreate}><SquarePlus className="size-4" /> Create</Button>}
        </div>
      </div>
      <div className={look.body}>
        <p className={cn('text-xs', look.description)}>{settingsListPanelProps.description}</p>

        {selectable && settingsListPanelProps.rows.length > 0 && (
          <SelectionBar className={look.selection} total={settingsListPanelProps.rows.length} selected={sel.picked.length} onSelectAll={sel.toggleAll} onClear={sel.clear}>
            <Button variant="destructive" size="sm" className="h-[34px] px-4"
              onClick={() => openConfirm(sel.picked, sel.picked.length === 1 ? `the selected ${settingsListPanelProps.noun.toLowerCase()}` : `these ${sel.picked.length} ${plural}`)}>
              <Trash2 className="size-3.5" /> Delete
            </Button>
          </SelectionBar>
        )}

        {settingsListPanelProps.error
          ? <EmptyState title={settingsListPanelProps.error.message}>{settingsListPanelProps.onRetry && <Button variant="link" onClick={settingsListPanelProps.onRetry}>Retry</Button>}</EmptyState>
          : table}
        {paged && !settingsListPanelProps.loading && !settingsListPanelProps.error && settingsListPanelProps.rows.length > PAGE_SIZES[0] && (
          <Pagination page={currentPage} perPage={perPage} total={settingsListPanelProps.rows.length} onPage={setPage} onPerPage={(count) => { setPerPage(count); setPage(1); }} />
        )}
      </div>

      {settingsListPanelProps.details && shown && (
        <RecordDetailDialog title="Details" layout="inline" actionsLayout="row" onClose={() => setViewing(null)}
          nav={detailNav(listed, shown, (id) => setViewing(listed.find((row) => row.id === id) ?? null))}
          heading={{ badge: settingsListPanelProps.details.badge?.(shown), title: settingsListPanelProps.details.title(shown), subtitle: settingsListPanelProps.details.subtitle?.(shown) }}
          facts={settingsListPanelProps.details.fields(shown).map(([label, value]) => ({ label, value }))}
          actions={!settingsListPanelProps.can.edit && !settingsListPanelProps.can.delete ? undefined : [
            settingsListPanelProps.can.edit && { label: 'Edit', icon: <SquarePen className="size-3.5" />, variant: 'secondary', onClick: () => { setViewing(null); settingsListPanelProps.onEdit(shown); } },
            settingsListPanelProps.can.delete && { label: 'Delete', icon: <Trash2 className="size-3.5" />, variant: 'destructive', onClick: () => askDelete(shown) },
          ]} />
      )}
      {settingsListPanelProps.children}
      {settingsListPanelProps.deleteUsage ? (
        <DeleteConfirmationDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)} busy={settingsListPanelProps.deleting}
          loading={usageLoading} recordLabel={usage?.record_label ?? confirm?.label ?? ''} blocked={usage?.blocked ?? []} related={usage?.related ?? []}
          blockedHint={usage?.blocked_hint} onConfirm={() => void runDelete()} />
      ) : (
        <ActionDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)} busy={settingsListPanelProps.deleting}
          message={confirm ? `Are you sure you want to delete ${confirm.label}? This cannot be undone.` : ''} confirmLabel="Delete" onConfirm={() => void runDelete()} />
      )}
    </section>
  );
}
