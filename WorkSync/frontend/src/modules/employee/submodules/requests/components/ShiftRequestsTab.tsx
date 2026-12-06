import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Check, CircleX, Copy, Download, Filter as FilterIcon, MessageSquare, Settings, SquareCheck, SquarePen, SquarePlus, SquareX, Trash2, UserCheck, UserX } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/alert-dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { DataTable, RowActionButton, type DataTableColumn, type SortOrder } from '@/components/common/DataTable';
import { SearchInput } from '@/components/common/SearchInput';
import { SelectionBar } from '@/components/common/SelectionBar';
import { EmptyState } from '@/components/common/EmptyState';
import { ColumnChooser, orderColumns } from '@/components/common/ColumnChooser';
import { AppliedFilters, FilterDrawer, describeFilters, type FilterValues } from '@/components/common/FilterDrawer';
import { PREFERENCE_KEYS } from '@/constants/storageKeys';
import { useDebounce } from '@/hooks/common/useDebounce';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { usePreference } from '@/hooks/queries/auth/usePreference';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useShiftRequestMutations, useShiftRequests } from '@/hooks/queries/employee/useShiftRequests';
import { shiftRequestService } from '../services/shiftRequest.service';
import type { RequestTabConfig } from '../constants/requests.tabs';
import { PARTNER_RESPONSE, STATUS_ORDER, STATUS_STYLE, statusBadge } from '../constants/shiftRequest.status';
import { GROUP_BY, shiftRequestFilterSections } from '../constants/shiftRequest.filters';
import type { ShiftRequest, ShiftRequestListParams, ShiftRequestSortKey, ShiftRequestTabKind, ShiftRequestView } from '../types/shiftRequest.types';
import { ShiftRequestDetailDialog } from './ShiftRequestDetailDialog';
import { ShiftRequestFormDialog, type ShiftRequestFormTarget } from './ShiftRequestFormDialog';
import { ShiftRequestComments } from './ShiftRequestComments';
import { personLabel } from './personLabel';
import { MyShiftBadge } from './MyShiftBadge';

const P = PERMISSIONS.shiftRequest;
type Row = ShiftRequest;

type Layout = { visible?: string[]; order: string[] };
/** `row` = one request (row or detail approve / reject); otherwise the bulk action on `ids`. */
type Confirm = { kind: 'delete' | 'approve' | 'reject' | 'available' | 'decline'; ids: number[]; message: string; row?: Row } | null;

const CONFIRM_LABEL: Record<NonNullable<Confirm>['kind'], string | undefined> = { delete: undefined, approve: 'Approve', reject: 'Reject', available: 'Accept', decline: 'Decline' };
const VIEW_LABEL: Record<ShiftRequestView, string> = { mine: 'My Requests', received: 'Received Requests', team: 'Team Requests' };
const VIEW_NOTE: Record<ShiftRequestTabKind, Partial<Record<ShiftRequestView, string>>> = {
  requests: { team: 'Shift requests from your team, waiting for your decision.' },
  allocations: {
    mine: 'Swap requests you sent to colleagues.',
    received: 'Colleagues asking to swap shifts with you. Accept or decline each request.',
    team: 'Swap requests from your team that the colleague accepted, waiting for your decision.',
  },
};

const asLayout = (saved: unknown): Layout => {
  const s = saved as Partial<Layout> | undefined;
  return s && Array.isArray(s.order) ? { visible: Array.isArray(s.visible) ? s.visible : undefined, order: s.order } : { order: [] };
};
/** Requested Till of a permanent request. */
const till = (r: Row) => (r.is_permanent ? 'Permanent' : r.requested_till);
const history = (r: Row) => [
  r.created_by_name && `Created by ${r.created_by_name}`,
  r.decided_by_name && `${STATUS_STYLE[r.status].label} by ${r.decided_by_name}`,
  r.expired && 'Expired automatically',
].filter(Boolean).join(' · ') || null;

const personCell = (p: Row['employee'] | null) => p && (
  <span className="flex items-center gap-2"><Avatar size="xs" src={p.photo_url} alt={p.name} /><span className={cn('truncate', !p.is_active && 'line-through opacity-60')} title={p.is_active ? undefined : 'Archived'}>{p.name}</span></span>
);

/** Status as a badge (swaps: Pending → Accepted → Approved / Rejected, or Declined). */
const statusColumn: DataTableColumn<Row> = {
  key: 'status', header: 'Status', width: 120, text: (r) => statusBadge(r).label,
  cell: (r) => { const st = statusBadge(r); return <Badge tone={st.tone} className={cn('whitespace-nowrap', st.className)} title={st.hint}>{st.label}</Badge>; },
};

/** Columns hidden until chosen in the column chooser (Horilla's default columns leave them out). */
const HIDDEN_BY_DEFAULT: Record<ShiftRequestTabKind, string[]> = {
  requests: ['description', 'comment', 'history'],
  allocations: ['user_availability', 'description', 'comment', 'history'],
};

/**
 * Employee → Requests → Shift Requests and Shift Allocations (swap requests) — Horilla's toolbar (Search, Filter,
 * Actions, Create), "Select (N)", the status legend (filters by status), status-coloured rows, the column chooser,
 * Group By and Approve / Reject / Duplicate / Edit / Delete per row. What each row allows comes from the server (`can`).
 */
export function ShiftRequestsTab({ tab, kind }: { tab: RequestTabConfig; kind: ShiftRequestTabKind }) {
  const { can, scopeOf, employeeId } = usePermission();
  // Sub tabs for employees: My Requests (manage their own, never approve / reject them), Received Requests (swaps
  // asking them: accept or decline) and, for approvers, Team Requests (decide the others'). Admin (no employee) sees one list.
  const views: ShiftRequestView[] = employeeId === null ? [] : [
    ...(kind === 'allocations' || can(P.approve) ? ['mine' as const] : []),
    ...(kind === 'allocations' ? ['received' as const] : []),
    ...(can(P.approve) ? ['team' as const] : []),
  ];
  const split = views.length > 0;
  const [chosenView, setView] = useState<ShiftRequestView>('mine');
  const view = split ? chosenView : undefined;
  const team = view === 'team';
  /** Team Requests: only actions whose scope reaches other employees; Received Requests: only accept / decline. */
  const forView = (key: string) => (view === 'received' ? false : team ? !['own', null].includes(scopeOf(key)) : can(key));
  const allowed = { create: forView(P.create), edit: forView(P.edit), delete: forView(P.delete), approve: can(P.approve) && (!split || team), export: can(P.export) };
  const { data: lookups } = useEmployeeLookups();
  const m = useShiftRequestMutations();

  // List: search, filters (Group By stays in the browser), status legend, sort.
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim());
  const [filters, setFilters] = useState<FilterValues>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [sort, setSort] = useState<{ key: ShiftRequestSortKey; order: SortOrder }>({ key: 'created', order: 'desc' });
  const { group_by: groupBy, ...serverFilters } = filters;
  const params: ShiftRequestListParams = { ...serverFilters, tab: kind, view, search: search || undefined, sort: sort.key, order: sort.order };
  const list = useShiftRequests(params);
  const rows = useMemo(() => list.data ?? [], [list.data]);
  const toggleSort = (key: string) => setSort((s) => (s.key === key ? { key: s.key, order: s.order === 'asc' ? 'desc' : 'asc' } : { key: key as ShiftRequestSortKey, order: 'asc' }));
  const sections = useMemo(() => shiftRequestFilterSections(lookups), [lookups]);
  const chips = describeFilters(sections, filters);
  const setStatus = (s: string) => setFilters(({ status, ...rest }) => (status === s ? rest : { ...rest, status: s }));

  // Dialogs.
  const [form, setForm] = useState<ShiftRequestFormTarget>(null);
  const [viewing, setViewing] = useState<Row | null>(null);
  const shown = viewing ? (rows.find((r) => r.id === viewing.id) ?? viewing) : null;
  const [commentsFor, setCommentsFor] = useState<Row | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);

  // Selection (Horilla "Select (N)"): any row, for export and the bulk actions.
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const ids = rows.map((r) => r.id);
  const picked = ids.filter((id) => selected.has(id));
  const pickedRows = rows.filter((r) => selected.has(r.id));
  const toggle = (id: number) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toggleAll = () => setSelected(picked.length === ids.length ? new Set() : new Set(ids));
  const bulkMenu = allowed.export || allowed.approve || allowed.delete || allowed.edit;

  // Columns: Employee is fixed; the others can be hidden or reordered (saved per user).
  const primaryColumn: DataTableColumn<Row> = { key: 'employee', header: 'Employee', sortKey: 'employee', width: 200, cell: (r) => personCell(r.employee), text: (r) => personLabel(r.employee) };
  const allColumns: DataTableColumn<Row>[] = useMemo(() => [
    ...(kind === 'allocations' ? [
      { key: 'allocated', header: 'Allocated Employee', width: 190, cell: (r: Row) => personCell(r.reallocate), text: (r: Row) => r.reallocate && personLabel(r.reallocate) },
      // Swaps: the status sits next to the colleague, so it never hides under the sticky Actions column.
      statusColumn,
      {
        key: 'user_availability', header: 'User Availability', width: 160, text: (r: Row) => r.partner_response && PARTNER_RESPONSE[r.partner_response].label,
        cell: (r: Row) => r.partner_response && (
          <span className={cn('flex items-center gap-1.5', PARTNER_RESPONSE[r.partner_response].text)}>
            <span className={cn('size-2 rounded-full', PARTNER_RESPONSE[r.partner_response].dot)} />{PARTNER_RESPONSE[r.partner_response].label}
          </span>
        ),
      },
    ] : []),
    { key: 'shift_name', header: 'Requested Shift', width: 150 },
    { key: 'previous_shift_name', header: 'Previous/Current Shift', width: 170 },
    { key: 'requested_date', header: 'Requested Date', sortKey: 'requested_date', width: 140 },
    { key: 'requested_till', header: 'Requested Till', sortKey: 'requested_till', width: 130, text: till },
    ...(kind === 'allocations' ? [] : [statusColumn]),
    { key: 'description', header: 'Description', width: 200 },
    {
      key: 'comment', header: 'Comment', width: 180, text: (r) => r.latest_comment,
      cell: (r) => (
        <button type="button" className="flex max-w-full items-center gap-1.5 text-primary hover:underline" onClick={(e) => { e.stopPropagation(); setCommentsFor(r); }}>
          <MessageSquare className="size-3.5 shrink-0" /><span className="truncate">{r.latest_comment ?? 'Add comment'}</span>
        </button>
      ),
    },
    { key: 'history', header: 'History', width: 220, text: history },
  ], [kind]);
  const [savedLayout, setSavedLayout] = usePreference<Layout>(kind === 'allocations' ? PREFERENCE_KEYS.shiftAllocationColumns : PREFERENCE_KEYS.shiftRequestColumns);
  const layout = asLayout(savedLayout);
  const saveLayout = (change: (l: Layout) => Layout) => setSavedLayout((prev) => change(asLayout(prev)));
  const ordered = useMemo(() => orderColumns(allColumns, layout.order), [allColumns, layout.order]);
  const visibleKeys = layout.visible ?? ordered.map((c) => c.key).filter((k) => !HIDDEN_BY_DEFAULT[kind].includes(k));
  const chooser = (
    <ColumnChooser columns={ordered} visible={visibleKeys} locked={primaryColumn}
      onChange={(visible) => saveLayout((l) => ({ ...l, visible }))} onReorder={(order) => saveLayout((l) => ({ ...l, order }))}
      onReset={() => saveLayout(() => ({ order: [] }))} />
  );

  // One request: accept / decline, approve / reject and delete, each after a confirm.
  const approve = (r: Row) => setConfirm({ kind: 'approve', ids: [r.id], row: r, message: `Approve ${r.employee.name}'s shift request?` });
  const reject = (r: Row) => setConfirm({
    kind: 'reject', ids: [r.id], row: r,
    message: r.status === 'approved' ? `Reject ${r.employee.name}'s approved shift request? The previous shift will be put back.` : `Reject ${r.employee.name}'s shift request?`,
  });
  const respond = (r: Row, available: boolean) => setConfirm({
    kind: available ? 'available' : 'decline', ids: [r.id], row: r,
    message: available
      ? `Accept the shift swap with ${r.employee.name}? You will work the ${r.previous_shift_name ?? 'previous'} shift from ${r.requested_date}${r.is_permanent ? '' : ` till ${r.requested_till}`}, once approved.`
      : `Decline the shift swap with ${r.employee.name}? The request will be canceled.`,
  });
  const del = (r: Row) => setConfirm({ kind: 'delete', ids: [r.id], message: 'Are you sure you want to delete this shift request?' });

  const actions = (r: Row) => {
    return (
    <>
      {/* Received Requests always show Accept / Decline; once answered (see Status) they stay, disabled. */}
      {(r.can.respond || view === 'received') && (
        <>
          <RowActionButton tone="success" label="Available" disabled={!r.can.respond} className="disabled:opacity-40" onClick={() => void respond(r, true)}><UserCheck /></RowActionButton>
          <RowActionButton tone="danger" label="Not available" disabled={!r.can.respond} className="disabled:opacity-40" onClick={() => void respond(r, false)}><UserX /></RowActionButton>
        </>
      )}
      {allowed.approve && <RowActionButton tone="success" label="Approve" disabled={!r.can.approve} className="disabled:opacity-50" onClick={() => void approve(r)}><Check /></RowActionButton>}
      {allowed.approve && <RowActionButton tone="danger" label="Reject" disabled={!r.can.reject} title={r.can.reject && r.status === 'approved' ? 'Undo the approval: the previous shift is put back' : 'Reject'} className="disabled:opacity-50" onClick={() => void reject(r)}><CircleX /></RowActionButton>}
      {allowed.create && <RowActionButton label="Duplicate" onClick={() => setForm({ mode: 'duplicate', row: r })}><Copy /></RowActionButton>}
      {allowed.edit && <RowActionButton label="Edit" disabled={!r.can.edit} className="disabled:opacity-40" onClick={() => setForm({ mode: 'edit', row: r })}><SquarePen /></RowActionButton>}
      {allowed.delete && <RowActionButton label="Delete" disabled={!r.can.delete} className="disabled:opacity-40" onClick={() => del(r)}><Trash2 /></RowActionButton>}
    </>
    );
  };
  const respondCount = view === 'received' || rows.some((r) => r.can.respond) ? 2 : 0;
  const actionCount = respondCount + (allowed.approve ? 2 : 0) + (allowed.create ? 1 : 0) + (allowed.edit ? 1 : 0) + (allowed.delete ? 1 : 0);

  // Bulk (Actions menu): approve / reject skip rows the user may not decide; delete only the deletable ones.
  const deletablePicked = pickedRows.filter((r) => r.can.delete).map((r) => r.id);
  const runConfirm = () => {
    if (!confirm) return;
    const one = confirm.row;
    const done = confirm.kind === 'delete'
      ? m.remove.mutateAsync(confirm.ids).then((n) => toast.success(n === 1 ? 'Shift request deleted.' : `${n} shift requests deleted.`))
      : one && (confirm.kind === 'available' || confirm.kind === 'decline')
        ? m.respond.mutateAsync({ id: one.id, available: confirm.kind === 'available' }).then(() => toast.success(confirm.kind === 'available' ? 'You accepted the swap. It now waits for approval.' : 'You declined the swap.'))
      : one && confirm.kind === 'approve' ? m.approve.mutateAsync(one.id).then(() => toast.success('Shift request approved.'))
      : one ? m.reject.mutateAsync(one.id).then(() => toast.success(one.status === 'approved' ? 'Shift request rejected and the shift was put back.' : 'Shift request rejected.'))
      : m.bulk.mutateAsync({ action: confirm.kind as 'approve' | 'reject', ids: confirm.ids }).then(({ done: n, skipped }) => {
        const verb = confirm.kind === 'approve' ? 'approved' : 'rejected';
        if (n) toast.success(`${n} shift request${n === 1 ? '' : 's'} ${verb}.`);
        if (skipped) toast.warning(`${skipped} request${skipped === 1 ? ' was' : 's were'} skipped (not allowed or already decided).`);
      });
    void done
      .then(() => { if (one) return; setSelected(new Set()); if (viewing && confirm.ids.includes(viewing.id)) setViewing(null); })
      .catch((e: Error) => toast.error(e.message))
      .finally(() => setConfirm(null));
  };
  const needSelection = () => toast.info('Select at least one request first.');

  const grouping = groupBy ? GROUP_BY[groupBy] : undefined;

  return (
    <section aria-label={tab.title} className="overflow-hidden rounded-md border border-border">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-muted px-3 py-3 sm:px-4">
        <div className="flex flex-wrap items-center gap-2"><h2 className="text-[15px] font-semibold">{tab.title}</h2><MyShiftBadge /></div>
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput value={searchText} onChange={setSearchText} />
          <Button variant="outline" onClick={() => setFilterOpen(true)}>
            <FilterIcon className="size-4" /> Filter
            {chips.length > 0 && <span className="grid size-[18px] place-items-center rounded-full bg-primary text-[11px] font-semibold text-white">{chips.length}</span>}
          </Button>
          {bulkMenu && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline"><Settings className="size-4" /> Actions</Button></DropdownMenuTrigger>
              <DropdownMenuContent>
                {allowed.export && (
                  <DropdownMenuItem onSelect={() => shiftRequestService.exportCsv(params, picked)}><Download className="size-4" /> {picked.length ? `Export (${picked.length})` : 'Export'}</DropdownMenuItem>
                )}
                {allowed.approve && (
                  <DropdownMenuItem onSelect={() => (picked.length ? setConfirm({ kind: 'approve', ids: picked, message: `Approve the ${picked.length} selected shift request${picked.length === 1 ? '' : 's'}?` }) : needSelection())}>
                    <SquareCheck className="size-4" /> Approve Requests
                  </DropdownMenuItem>
                )}
                {allowed.approve && (
                  <DropdownMenuItem onSelect={() => (picked.length ? setConfirm({ kind: 'reject', ids: picked, message: `Reject the ${picked.length} selected shift request${picked.length === 1 ? '' : 's'}?` }) : needSelection())}>
                    <SquareX className="size-4" /> Reject Requests
                  </DropdownMenuItem>
                )}
                {allowed.delete && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem tone="danger" onSelect={() => (deletablePicked.length
                      ? setConfirm({ kind: 'delete', ids: deletablePicked, message: deletablePicked.length === 1 ? 'Are you sure you want to delete this shift request?' : `Are you sure you want to delete these ${deletablePicked.length} shift requests?` })
                      : (picked.length ? toast.info('Approved requests can’t be deleted. Reject them first.') : needSelection()))}>
                      <Trash2 className="size-4" /> Delete
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {allowed.create && <Button onClick={() => setForm({ mode: 'create' })}><SquarePlus className="size-4" /> Create</Button>}
        </div>
      </div>
      <div className="p-2 sm:px-2.5">
        {split && (
          <Tabs value={view} onValueChange={(v) => { setView(v as ShiftRequestView); setSelected(new Set()); }} className="mx-1 mt-1 mb-2">
            <TabsList look="sub" aria-label={`${tab.title} view`}>
              {views.map((v) => <TabsTrigger key={v} value={v} look="sub">{VIEW_LABEL[v]}</TabsTrigger>)}
            </TabsList>
          </Tabs>
        )}
        <p className="mx-1 mt-1 mb-2 text-xs text-text-soft">{(view && VIEW_NOTE[kind][view]) ?? tab.description}</p>
        <div className="mx-1 mb-3 flex flex-wrap items-center justify-between gap-2">
          <SelectionBar total={ids.length} selected={picked.length} onSelectAll={toggleAll} onClear={() => setSelected(new Set())} />
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
            {STATUS_ORDER.map((st) => (
              <Button key={st} variant="outline" size="sm" aria-pressed={filters.status === st} onClick={() => setStatus(st)}
                className={cn('h-[34px] px-4', filters.status === st && 'border-primary text-primary')}>
                <span className={cn('size-3 rounded-full', STATUS_STYLE[st].dot)} /> {STATUS_STYLE[st].label}
              </Button>
            ))}
          </div>
        </div>
        <AppliedFilters items={chips} onRemove={(key) => setFilters(({ [key]: _, ...rest }) => rest)} onClearAll={() => setFilters({})} />
        {list.error
          ? <EmptyState title={list.error.message}><Button variant="link" onClick={() => void list.refetch()}>Retry</Button></EmptyState>
          : (
            <DataTable<Row>
              rows={rows} loading={list.isLoading}
              empty={<EmptyState title={search || chips.length ? 'No shift requests match' : 'No records available at the moment'} />}
              primaryColumn={primaryColumn} columns={ordered.filter((c) => visibleKeys.includes(c.key))}
              actionsHeader={chooser} sort={sort} onSort={toggleSort}
              selection={{ selected, onToggle: toggle, onTogglePage: toggleAll, label: (r) => r.employee.name }}
              rowAccent={(r) => STATUS_STYLE[r.status].edge}
              groupBy={grouping && ((r) => ({ key: grouping.of(r), label: grouping.of(r) }))} expandAll={!!search}
              rowActions={actions} actionsWidth={32 * actionCount + 80}
              onRowClick={setViewing} maxHeight="calc(100dvh - 360px)" />
          )}
      </div>

      <ShiftRequestDetailDialog row={shown} rows={rows} onNavigate={setViewing} onClose={() => setViewing(null)}
        onComments={setCommentsFor}
        onApprove={allowed.approve ? approve : undefined} onReject={allowed.approve ? reject : undefined}
        onDuplicate={allowed.create ? (r) => { setViewing(null); setForm({ mode: 'duplicate', row: r }); } : undefined}
        onEdit={allowed.edit ? (r) => { setViewing(null); setForm({ mode: 'edit', row: r }); } : undefined}
        onDelete={allowed.delete ? del : undefined} />
      <ShiftRequestFormDialog target={form} kind={kind} onClose={() => setForm(null)} />
      <ShiftRequestComments row={commentsFor} onClose={() => setCommentsFor(null)} />
      <FilterDrawer open={filterOpen} onOpenChange={setFilterOpen} title={`Filter ${tab.title}`} sections={sections} values={filters}
        onApply={(v) => { setFilters(v); setFilterOpen(false); }} />
      <ConfirmDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)} busy={m.remove.isPending || m.bulk.isPending || m.approve.isPending || m.reject.isPending || m.respond.isPending}
        message={confirm?.message ?? ''} confirmLabel={confirm ? CONFIRM_LABEL[confirm.kind] : undefined} onConfirm={runConfirm} />
    </section>
  );
}
