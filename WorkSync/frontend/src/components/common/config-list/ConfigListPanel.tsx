import { useMemo, useState, type ReactNode } from 'react';
import { SquarePen, SquarePlus, Trash2 } from 'lucide-react';
import { DataTable, RowActionButton, type DataTableColumn, type SortOrder } from '@/components/common/DataTable';
import { SearchInput } from '@/components/common/SearchInput';
import type { ListGroup } from '@/components/common/GroupedList';
import { EmptyState } from '@/components/common/EmptyState';
import { SelectionBar } from '@/components/common/SelectionBar';
import { ColumnChooser, orderColumns } from '@/components/common/ColumnChooser';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/alert-dialog';

export interface ConfigRow { id: number; name: string }

interface ConfigListPanelProps<T extends ConfigRow> {
  title: string;
  /** Singular, for messages ("Delete 2 selected shifts"). */
  noun: string;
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
  can: { create: boolean; edit: boolean; delete: boolean };
  onCreate: () => void;
  onEdit: (row: T) => void;
  /** Deletes the ids; resolves when done (the caller shows the toast). */
  onDelete: (ids: number[]) => Promise<unknown>;
  deleting: boolean;
  /** Shows the "Columns — show, hide, or reorder" chooser; the choice is kept in this browser under this key. */
  columnsKey?: string;
  /** Extra content under the list (e.g. the form dialog). */
  children?: ReactNode;
}

/**
 * One settings list (Horilla configuration tables): a grey bar with title, search and Create, the description,
 * "Select (N)" with bulk delete, the table (optionally grouped) with edit / delete per row, and the delete confirmation.
 * Buttons appear only with the matching permission.
 */
/** Saved column choice ({ visible, order }); empty when nothing is saved or storage is unavailable. */
function readLayout(key?: string): { visible?: string[]; order: string[] } {
  try {
    const saved = key ? JSON.parse(localStorage.getItem(key) ?? 'null') : null;
    if (saved && Array.isArray(saved.order)) return { visible: Array.isArray(saved.visible) ? saved.visible : undefined, order: saved.order };
  } catch { /* storage unavailable or bad value */ }
  return { order: [] };
}

export function ConfigListPanel<T extends ConfigRow>(p: ConfigListPanelProps<T>) {
  const [confirm, setConfirm] = useState<{ ids: number[]; label: string } | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const plural = `${p.noun.toLowerCase()}s`;
  const selectable = p.can.delete && !p.groupBy;
  const shownIds = p.rows.map((r) => r.id);
  const picked = shownIds.filter((id) => selected.has(id));

  const [layout, setLayout] = useState<{ visible?: string[]; order: string[] }>(() => readLayout(p.columnsKey));
  const saveLayout = (next: typeof layout) => {
    setLayout(next);
    try { if (p.columnsKey) localStorage.setItem(p.columnsKey, JSON.stringify(next)); } catch { /* storage unavailable */ }
  };
  const allColumns = useMemo(() => orderColumns(p.columns ?? [], layout.order), [p.columns, layout.order]);
  const visibleKeys = layout.visible ?? allColumns.map((c) => c.key);
  const columns = p.columnsKey ? allColumns.filter((c) => visibleKeys.includes(c.key)) : (p.columns ?? []);
  const chooser = p.columnsKey && (
    <ColumnChooser columns={allColumns} visible={visibleKeys} locked={p.primaryColumn}
      onChange={(visible) => saveLayout({ ...layout, visible })} onReorder={(order) => saveLayout({ ...layout, order })}
      onReset={() => saveLayout({ order: [] })} />
  );

  const toggle = (id: number) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setSelected(picked.length === shownIds.length ? new Set() : new Set(shownIds));
  const runDelete = () => confirm && p.onDelete(confirm.ids).then(() => setSelected(new Set())).finally(() => setConfirm(null));

  const actions = p.can.edit || p.can.delete ? (r: T) => (
    <>
      {p.can.edit && <RowActionButton label={`Edit ${r.name}`} onClick={() => p.onEdit(r)}><SquarePen /></RowActionButton>}
      {p.can.delete && <RowActionButton tone="danger" label={`Delete ${r.name}`} onClick={() => setConfirm({ ids: [r.id], label: `"${r.name}"` })}><Trash2 /></RowActionButton>}
    </>
  ) : undefined;
  const empty = <EmptyState title={p.search ? `No ${plural} match "${p.search}"` : 'No records available at the moment'} />;

  return (
    <section aria-label={p.title} className="overflow-hidden rounded-md border border-border">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-muted px-3 py-3 sm:px-4">
        <h2 className="text-[15px] font-semibold">{p.title}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={p.search} onChange={p.onSearch} />
          {p.can.create && <Button onClick={p.onCreate}><SquarePlus className="size-4" /> Create</Button>}
        </div>
      </div>
      <div className="p-2 sm:px-2.5">
        <p className="mx-1 mb-2 mt-1 text-xs text-text-soft">{p.description}</p>

        {selectable && p.rows.length > 0 && (
          <SelectionBar className="mx-1 mb-3" total={p.rows.length} selected={picked.length} onSelectAll={toggleAll} onClear={() => setSelected(new Set())}>
            <Button variant="destructive" size="sm" className="h-[34px] px-4"
              onClick={() => setConfirm({ ids: picked, label: `${picked.length} selected ${picked.length === 1 ? p.noun.toLowerCase() : plural}` })}>
              <Trash2 className="size-3.5" /> Delete
            </Button>
          </SelectionBar>
        )}

        {p.error ? (
          <EmptyState title={p.error.message}>{p.onRetry && <Button variant="link" onClick={p.onRetry}>Retry</Button>}</EmptyState>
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
            selection={selectable ? { selected, onToggle: toggle, onTogglePage: toggleAll, label: (r) => r.name } : undefined}
            rowActions={actions ?? (chooser ? () => null : undefined)}
            actionsWidth={actions ? 36 * ((p.can.edit ? 1 : 0) + (p.can.delete ? 1 : 0)) + (chooser ? 80 : 40) : chooser ? 120 : undefined}
            groupBy={p.groupBy}
            expandAll={!!p.search}
            maxHeight="calc(100dvh - 330px)"
          />
        )}
      </div>

      {p.children}
      <ConfirmDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} busy={p.deleting} confirmLabel="Delete"
        message={confirm ? `Do you want to delete ${confirm.label}? This cannot be undone.` : ''} onConfirm={() => void runDelete()} />
    </section>
  );
}
