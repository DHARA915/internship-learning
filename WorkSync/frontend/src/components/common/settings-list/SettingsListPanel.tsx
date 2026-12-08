import { useMemo, useState, type ReactNode } from 'react';
import { useColumnLayout } from '@/hooks/common/useColumnLayout';
import { useRowSelection } from '@/hooks/common/useRowSelection';
import { SquarePen, SquarePlus, Trash2 } from 'lucide-react';
import { DataTable, RowActionButton, type DataTableColumn, type SortOrder } from '@/components/common/DataTable';
import { SearchInput } from '@/components/common/SearchInput';
import { GroupedList, type ListGroup } from '@/components/common/GroupedList';
import { PageLoader } from '@/components/common/PageLoader';
import { EmptyState } from '@/components/common/EmptyState';
import { SelectionBar } from '@/components/common/SelectionBar';
import { ColumnChooser } from '@/components/common/ColumnChooser';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { cn } from '@/lib/cn';
import { SettingsDetailDialog, type SettingsDetails } from './SettingsDetailDialog';

export interface SettingsRow { id: number; name: string }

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
 * the optional Columns chooser and the delete confirmation. Buttons appear only with the matching permission.
 */
export function SettingsListPanel<T extends SettingsRow>(p: SettingsListPanelProps<T>) {
  const [confirm, setConfirm] = useState<{ ids: number[]; label: string } | null>(null);
  const plural = p.plural ?? `${p.noun.toLowerCase()}s`;
  const look = LOOK[p.look ?? 'bar'];
  const selectable = p.can.delete && !p.groupBy && p.bulkSelect !== false;
  const sel = useRowSelection(p.rows);

  const layout = useColumnLayout(p.columns ?? [], p.columnsKey);
  const columns = p.columnsKey ? layout.columns : (p.columns ?? []);
  const chooser = p.columnsKey && <ColumnChooser {...layout.chooser} locked={p.primaryColumn} />;


  const runDelete = () => confirm && p.onDelete(confirm.ids).then(() => {
    sel.clear();
    if (viewing && confirm.ids.includes(viewing.id)) setViewing(null);
  }).finally(() => setConfirm(null));

  const [viewing, setViewing] = useState<T | null>(null);
  // ‹ › follow the listed order (grouped rows sit under their group, groups in order of first appearance).
  const listed = useMemo(() => {
    if (!p.groupBy) return p.rows;
    const keys = [...new Set(p.rows.map((row) => p.groupBy!(row).key))];
    return keys.flatMap((currentKeys) => p.rows.filter((row) => p.groupBy!(row).key === currentKeys));
  }, [p.rows, p.groupBy]);
  // Keep the shown row fresh after an edit.
  const shown = viewing ? (p.rows.find((row) => row.id === viewing.id) ?? viewing) : null;
  const askDelete = (r: T) => setConfirm({ ids: [r.id], label: `this ${p.noun.toLowerCase()}` });

  const actions = p.can.edit || p.can.delete ? (r: T) => (
    <>
      {p.can.edit && <RowActionButton label={`Edit ${r.name}`} onClick={() => p.onEdit(r)}><SquarePen /></RowActionButton>}
      {p.can.delete && <RowActionButton tone="danger" label={`Delete ${r.name}`} onClick={() => askDelete(r)}><Trash2 /></RowActionButton>}
    </>
  ) : undefined;
  const empty = <EmptyState title={p.search ? `No ${plural} match "${p.search}"` : 'No records available at the moment'} />;

  const table = p.groupBy && p.groupStyle === 'list' ? (
    p.loading ? <PageLoader inline /> : p.rows.length
      ? <GroupedList items={p.rows} groupBy={p.groupBy} itemLabel={(r) => r.name} header={p.noun} actions={actions} expandAll={!!p.search} />
      : empty
  ) : (
    <DataTable<T>
      rows={p.rows}
      loading={p.loading}
      empty={empty}
      primaryColumn={p.primaryColumn}
      columns={columns}
      actionsHeader={chooser || undefined}
      sort={{ key: p.primaryColumn.sortKey ?? 'name', order: p.order }}
      onSort={p.onToggleOrder}
      selection={selectable ? { selected: sel.selected, onToggle: sel.toggle, onTogglePage: sel.toggleAll, label: (r) => r.name } : undefined}
      rowActions={actions ?? (chooser ? () => null : undefined)}
      actionsWidth={actions ? 36 * ((p.can.edit ? 1 : 0) + (p.can.delete ? 1 : 0)) + (chooser ? 80 : 40) : chooser ? 120 : undefined}
      groupBy={p.groupBy}
      expandAll={!!p.search}
      onRowClick={p.details ? setViewing : undefined}
      maxHeight={p.look === 'card' ? undefined : 'calc(100dvh - 330px)'}
    />
  );

  return (
    <section aria-label={p.title} className={look.root}>
      <div className={cn('flex flex-wrap items-center justify-between gap-3', look.head)}>
        <h2 className={cn('font-semibold', look.title)}>{p.title}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={p.search} onChange={p.onSearch} />
          {p.can.create && <Button onClick={p.onCreate}><SquarePlus className="size-4" /> Create</Button>}
        </div>
      </div>
      <div className={look.body}>
        <p className={cn('text-xs', look.description)}>{p.description}</p>

        {selectable && p.rows.length > 0 && (
          <SelectionBar className={look.selection} total={p.rows.length} selected={sel.picked.length} onSelectAll={sel.toggleAll} onClear={sel.clear}>
            <Button variant="destructive" size="sm" className="h-[34px] px-4"
              onClick={() => setConfirm({ ids: sel.picked, label: sel.picked.length === 1 ? `the selected ${p.noun.toLowerCase()}` : `these ${sel.picked.length} ${plural}` })}>
              <Trash2 className="size-3.5" /> Delete
            </Button>
          </SelectionBar>
        )}

        {p.error
          ? <EmptyState title={p.error.message}>{p.onRetry && <Button variant="link" onClick={p.onRetry}>Retry</Button>}</EmptyState>
          : table}
      </div>

      {p.details && (
        <SettingsDetailDialog<T> row={shown} rows={listed} details={p.details} onNavigate={setViewing} onClose={() => setViewing(null)}
          onEdit={p.can.edit ? (r) => { setViewing(null); p.onEdit(r); } : undefined}
          onDelete={p.can.delete ? askDelete : undefined} />
      )}
      {p.children}
      <ConfirmDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} busy={p.deleting}
        message={confirm ? `Are you sure you want to delete ${confirm.label}?` : ''} onConfirm={() => void runDelete()} />
    </section>
  );
}
