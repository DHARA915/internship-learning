import { useState, type ReactNode } from 'react';
import { SquarePen, SquarePlus, Trash2 } from 'lucide-react';
import { DataTable, RowActionButton, type DataTableColumn, type SortOrder } from '@/components/common/DataTable';
import { SearchInput } from '@/components/common/SearchInput';
import { GroupedList, type ListGroup } from '@/components/common/GroupedList';
import { EmptyState } from '@/components/common/EmptyState';
import { SelectionBar } from '@/components/common/SelectionBar';
import { PageLoader } from '@/components/common/PageLoader';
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
  /** Grouped layout instead of a table (rows under their parent). */
  groupBy?: (row: T) => ListGroup;
  can: { create: boolean; edit: boolean; delete: boolean };
  onCreate: () => void;
  onEdit: (row: T) => void;
  /** Deletes the ids; resolves when done (the caller shows the toast). */
  onDelete: (ids: number[]) => Promise<unknown>;
  deleting: boolean;
  /** Extra content under the list (e.g. the form dialog). */
  children?: ReactNode;
}

/**
 * One settings list in a card (Horilla configuration tables): title, search, Create, "Select (N)" with bulk
 * delete, the table (or grouped list) with edit / delete per row, and the delete confirmation.
 * Buttons appear only with the matching permission.
 */
export function ConfigListPanel<T extends ConfigRow>(p: ConfigListPanelProps<T>) {
  const [confirm, setConfirm] = useState<{ ids: number[]; label: string } | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const plural = p.title.toLowerCase();
  const selectable = p.can.delete && !p.groupBy;
  const shownIds = p.rows.map((r) => r.id);
  const picked = shownIds.filter((id) => selected.has(id));

  const toggle = (id: number) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setSelected(picked.length === shownIds.length ? new Set() : new Set(shownIds));
  const runDelete = () => confirm && p.onDelete(confirm.ids).then(() => setSelected(new Set())).finally(() => setConfirm(null));

  const actions = p.can.edit || p.can.delete ? (r: T) => (
    <>
      {p.can.edit && <RowActionButton label={`Edit ${r.name}`} onClick={() => p.onEdit(r)}><SquarePen /></RowActionButton>}
      {p.can.delete && <RowActionButton tone="danger" label={`Delete ${r.name}`} onClick={() => setConfirm({ ids: [r.id], label: `"${r.name}"` })}><Trash2 /></RowActionButton>}
    </>
  ) : undefined;
  const empty = <EmptyState title={p.search ? `No ${plural} match "${p.search}"` : `No ${plural} yet`} />;

  return (
    <div className="rounded-xl bg-card p-4 shadow-card sm:p-5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold">{p.title}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={p.search} onChange={p.onSearch} />
          {p.can.create && <Button onClick={p.onCreate}><SquarePlus className="size-4" /> Create</Button>}
        </div>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">{p.description}</p>

      {selectable && p.rows.length > 0 && (
        <SelectionBar className="mb-3" total={p.rows.length} selected={picked.length} onSelectAll={toggleAll} onClear={() => setSelected(new Set())}>
          <Button variant="destructive" size="sm" className="h-[34px] px-4"
            onClick={() => setConfirm({ ids: picked, label: `${picked.length} selected ${picked.length === 1 ? p.noun.toLowerCase() : plural}` })}>
            <Trash2 className="size-3.5" /> Delete
          </Button>
        </SelectionBar>
      )}

      {p.error ? (
        <EmptyState title={p.error.message}>{p.onRetry && <Button variant="link" onClick={p.onRetry}>Retry</Button>}</EmptyState>
      ) : p.groupBy ? (
        p.loading ? <PageLoader inline /> : p.rows.length
          ? <GroupedList items={p.rows} groupBy={p.groupBy} itemLabel={(r) => r.name} header={p.noun} actions={actions} expandAll={!!p.search} />
          : empty
      ) : (
        <DataTable<T>
          rows={p.rows}
          loading={p.loading}
          empty={empty}
          primaryColumn={p.primaryColumn}
          columns={p.columns ?? []}
          sort={{ key: p.primaryColumn.sortKey ?? 'name', order: p.order }}
          onSort={p.onToggleOrder}
          selection={selectable ? { selected, onToggle: toggle, onTogglePage: toggleAll, label: (r) => r.name } : undefined}
          rowActions={actions}
          actionsWidth={actions ? 36 * ((p.can.edit ? 1 : 0) + (p.can.delete ? 1 : 0)) + 40 : undefined}
        />
      )}

      {p.children}
      <ConfirmDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} busy={p.deleting} confirmLabel="Delete"
        message={confirm ? `Do you want to delete ${confirm.label}? This cannot be undone.` : ''} onConfirm={() => void runDelete()} />
    </div>
  );
}
