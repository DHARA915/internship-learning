import { useMemo, useState } from 'react';
import { useLocation } from 'react-router';
import { toast } from 'sonner';
import { SquarePen, SquarePlus, Trash2 } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useOrganizationList, useOrganizationMutations } from '@/hooks/queries/settings/useOrganization';
import { DataTable, RowActionButton, type DataTableColumn } from '@/components/common/DataTable';
import { SearchInput } from '@/components/common/SearchInput';
import { EmptyState } from '@/components/common/EmptyState';
import { PageLoader } from '@/components/common/PageLoader';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { ORG_CONFIG } from '../constants/organization.config';
import { OrgFormDialog, type OrgFormTarget } from '../components/OrgFormDialog';
import { OrgGroupedList } from '../components/OrgGroupedList';
import type { OrgRow, OrgType } from '../types/organization.types';

const TYPES: OrgType[] = ['companies', 'departments', 'job-positions', 'job-roles'];

/** Settings → Organization → Companies / Departments / Job Positions / Job Roles (the URL picks the list). */
export default function OrganizationPage() {
  const segment = useLocation().pathname.split('/').filter(Boolean).at(-1) as OrgType;
  const type = TYPES.includes(segment) ? segment : 'departments';
  // A new list starts with a clean search, selection and dialogs.
  return <OrgList key={type} type={type} />;
}

function OrgList({ type }: { type: OrgType }) {
  const cfg = ORG_CONFIG[type];
  useDocumentTitle(cfg.title);
  const { can } = usePermission();
  const canCreate = can(P.organization.create);
  const canEdit = can(P.organization.edit);
  const canDelete = can(P.organization.delete);

  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim());
  const [order, setOrder] = useState<'asc' | 'desc'>('asc');
  const list = useOrganizationList(type, { search: search || undefined, order });
  const rows = useMemo(() => list.data ?? [], [list.data]);
  const { remove } = useOrganizationMutations(type);

  const [formTarget, setFormTarget] = useState<OrgFormTarget>(null);
  const [confirm, setConfirm] = useState<{ ids: number[]; label: string } | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const selectable = canDelete && !cfg.groupBy;
  const shownIds = rows.map((r) => r.id);
  const picked = shownIds.filter((id) => selected.has(id));

  const toggle = (id: number) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setSelected(picked.length === shownIds.length ? new Set() : new Set(shownIds));

  const runDelete = () => confirm && remove.mutate(confirm.ids, {
    onSuccess: (n) => { toast.success(n === 1 ? `${cfg.noun} deleted successfully.` : `${n} ${cfg.title.toLowerCase()} deleted successfully.`); setSelected(new Set()); setConfirm(null); },
    // In-use rows can't be deleted; the server says where they're used.
    onError: (err) => { toast.error(err.message, { duration: 8000 }); setConfirm(null); },
  });

  const actions = (canEdit || canDelete) ? (r: OrgRow) => (
    <>
      {canEdit && <RowActionButton label={`Edit ${r.name}`} onClick={() => setFormTarget(r)}><SquarePen /></RowActionButton>}
      {canDelete && <RowActionButton tone="danger" label={`Delete ${r.name}`} onClick={() => setConfirm({ ids: [r.id], label: `"${r.name}"` })}><Trash2 /></RowActionButton>}
    </>
  ) : undefined;

  const nameColumn: DataTableColumn<OrgRow> = { key: 'name', header: cfg.noun, sortKey: 'name', width: 220, text: (r) => r.name };

  return (
    <div className="rounded-xl bg-card p-4 shadow-card sm:p-5">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold">{cfg.title}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={searchText} onChange={setSearchText} />
          {canCreate && <Button onClick={() => setFormTarget('new')}><SquarePlus className="size-4" /> Create</Button>}
        </div>
      </div>
      <p className="mb-4 text-xs text-muted-foreground">{cfg.description}</p>

      {selectable && rows.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          {picked.length === 0 ? (
            <Button variant="outlinePrimary" size="sm" className="h-[34px] px-4" onClick={toggleAll}>Select ({rows.length})</Button>
          ) : (
            <>
              <Button variant="outlinePrimary" size="sm" className="h-[34px] bg-accent px-4" onClick={() => setSelected(new Set())}>Unselect All</Button>
              <span className="text-xs text-text-soft"><strong className="text-primary">{picked.length}</strong> selected</span>
              <Button variant="destructive" size="sm" className="h-[34px] px-4" onClick={() => setConfirm({ ids: picked, label: `${picked.length} selected ${picked.length === 1 ? cfg.noun.toLowerCase() : cfg.title.toLowerCase()}` })}>
                <Trash2 className="size-3.5" /> Delete
              </Button>
            </>
          )}
        </div>
      )}

      {list.isError ? (
        <EmptyState title={(list.error as Error).message}><Button variant="link" onClick={() => void list.refetch()}>Retry</Button></EmptyState>
      ) : cfg.groupBy ? (
        list.isPending ? <PageLoader inline /> : rows.length
          ? <OrgGroupedList rows={rows} groupBy={cfg.groupBy} actions={actions} expandAll={!!search} noun={cfg.noun} />
          : <EmptyState title={search ? `No ${cfg.title.toLowerCase()} match "${search}"` : `No ${cfg.title.toLowerCase()} yet`} />
      ) : (
        <DataTable<OrgRow>
          rows={rows}
          loading={list.isPending}
          empty={<EmptyState title={search ? `No ${cfg.title.toLowerCase()} match "${search}"` : `No ${cfg.title.toLowerCase()} yet`} />}
          primaryColumn={nameColumn}
          columns={cfg.columns ?? []}
          sort={{ key: 'name', order }}
          onSort={() => setOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
          selection={selectable ? { selected, onToggle: toggle, onTogglePage: toggleAll, label: (r) => r.name } : undefined}
          rowActions={actions}
          actionsWidth={actions ? 36 * ((canEdit ? 1 : 0) + (canDelete ? 1 : 0)) + 40 : undefined}
        />
      )}

      <OrgFormDialog type={type} target={formTarget} onClose={() => setFormTarget(null)} />
      <ConfirmDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} busy={remove.isPending} confirmLabel="Delete"
        message={confirm ? `Do you want to delete ${confirm.label}? This cannot be undone.` : ''} onConfirm={runDelete} />
    </div>
  );
}
