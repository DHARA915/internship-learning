import { useMemo, useState } from 'react';
import { Archive, ArchiveRestore, SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton, type DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { QuickFilters } from '@/components/common/QuickFilters';
import { SelectionBar } from '@/components/common/SelectionBar';
import { FilterDrawer, describeFilters, type FilterSection } from '@/components/common/FilterDrawer';
import { usePermission } from '@/hooks/auth/usePermission';
import { useRowSelection } from '@/hooks/common/useRowSelection';
import { useScopedLookups } from '@/hooks/queries/employee/useEmployees';
import { useRotationAssignMutations, useRotationAssigns, useRotationOptions } from '@/hooks/queries/employee/useRotationAssigns';
import { formatDate } from '@/utils/date';
import { useRequestList } from '../../requests/hooks/useRequestList';
import { RequestViewTabs } from '../../requests/components/RequestViewTabs';
import { statusQuickFilters } from '../../requests/constants/statusChips';
import { PersonCell } from '../../requests/components/requestCells';
import { personLabel } from '../../requests/components/personLabel';
import { BASED_ON_LABEL, ROTATION_CONFIG } from '../constants/rotationAssign.config';
import { GROUP_BY, rotationFilterSections } from '../constants/rotationAssign.filters';
import type { RotationAssign, RotationAssignListParams, RotationAssignStatus, RotationAssignView, RotationKind, RotationSortKey } from '../types/rotationAssign.types';
import { BulkActionsMenu } from '@/components/common/BulkActionsMenu';
import { RotationAssignFormDialog, type RotationFormTarget } from './RotationAssignFormDialog';
import { useListValue } from '@/hooks/store/useListValue';

type Row = RotationAssign;
type Confirm = { kind: 'archive' | 'unarchive' | 'delete'; ids: number[]; message: string } | null;

const VIEW_LABEL: Record<RotationKind, Record<RotationAssignView, string>> = {
  shift: { team: 'Assign Rotating Shift', mine: 'My Rotating Shift' },
  work_type: { team: 'Assign Rotating Work Type', mine: 'My Rotating Work Type' },
};

/** Inside one employee's profile the list is already theirs: drop the Employee / name filters. */
const PINNED_HIDDEN = ['employee_id', 'name_or_badge'];
const forProfile = (sections: FilterSection[]) => sections.map((section) => ({ ...section, fields: section.fields.filter((field) => !PINNED_HIDDEN.includes(field.key)) })).filter((value) => value.fields.length);

/** Legend / quick filter, like the Requests status pills: the dot and the row's left edge. */
const STATUS_STYLE: Record<RotationAssignStatus, { label: string; dot: string; edge: string }> = {
  active: { label: 'Active', dot: 'bg-success', edge: 'border-l-success' },
  inactive: { label: 'Inactive', dot: 'bg-text-soft', edge: 'border-l-border' },
};
const STATUS_ORDER: RotationAssignStatus[] = ['active', 'inactive'];
const STATUS_CHIPS = statusQuickFilters(STATUS_ORDER, STATUS_STYLE);
const NOTE: Record<RotationAssignView, string> = {
  team: 'Assign and manage the rotations of your team. Inactive (archived) ones no longer rotate: Un-Archive starts them again.',
  mine: 'Your own rotation. It is set by your reporting manager or HR, so you can view it here but not change it.',
};

/**
 * Employee → Work Schedules → Rotating Shift Assign / Rotating Work Type Assign (Horilla): Search, Filter, Actions
 * (Archive, Un-Archive, Delete), Create, "Select (N)", Active / Inactive pills and My / Team tabs, the column chooser and Group By.
 * What each row allows comes from the server (`can`), so a manager only changes the team.
 */
export function RotationAssignTab({ kind, employeeId: profileOf }: { kind: RotationKind; /** Shown inside one employee's profile: only theirs, and a new one is for them. */ employeeId?: number }) {
  const rotationConfig = ROTATION_CONFIG[kind];
  const { can, employeeId, reaches, isSelf, isSuperAdmin } = usePermission();
  // On someone else's profile the list is that employee's. On your own profile it works like the page: Assign (the team) and My (yours).
  const pinned = profileOf !== undefined && isSelf(profileOf) ? undefined : profileOf;
  const listKey = `employee.work-schedules.${kind}${profileOf !== undefined ? `.profile.${profileOf}` : ''}`;
  // Anyone who can assign gets two tabs: Assign (the team, never themselves) and My (their own, read only; set by someone above them).
  const canManage = can(rotationConfig.perms.create) || can(rotationConfig.perms.edit) || can(rotationConfig.perms.delete);
  const views: RotationAssignView[] = employeeId === null || pinned !== undefined || !canManage ? [] : ['team', 'mine'];
  const [chosenView, setView] = useListValue<RotationAssignView>(listKey, 'tab', 'team');
  const view = views.length ? chosenView : undefined;
  const mineOnly = view === 'mine';
  // Inside a profile: not for your own profile (you can't assign yourself), and only within your reach of that employee.
  const ownProfile = pinned !== undefined && isSelf(pinned) && !isSuperAdmin;
  const allowed = pinned !== undefined
    ? { create: reaches(rotationConfig.perms.create, pinned) && !ownProfile, edit: reaches(rotationConfig.perms.edit, pinned) && !ownProfile, delete: reaches(rotationConfig.perms.delete, pinned) && !ownProfile }
    : { create: can(rotationConfig.perms.create) && !mineOnly, edit: can(rotationConfig.perms.edit) && !mineOnly, delete: can(rotationConfig.perms.delete) && !mineOnly };
  const { data: lookups } = useScopedLookups(rotationConfig.perms.view);
  const { data: options } = useRotationOptions(kind, true);
  const mutations = useRotationAssignMutations(kind);

  const list = useRequestList<RotationSortKey>(listKey, 'created');
  const params: RotationAssignListParams = { ...list.serverFilters, ...(pinned !== undefined && { employee_id: String(pinned) }), status: list.filters.status as RotationAssignStatus | undefined, view, search: list.search || undefined, sort: list.sort.key, order: list.sort.order };
  const query = useRotationAssigns(kind, params);
  const rows = useMemo(() => query.data ?? [], [query.data]);
  const sections = useMemo(() => (pinned === undefined ? (items: FilterSection[]) => items : forProfile)(rotationFilterSections(kind, lookups, options)), [kind, lookups, options, pinned]);
  const chips = describeFilters(sections, list.filters);
  const sel = useRowSelection(rows);

  const [form, setForm] = useState<RotationFormTarget>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);

  const archiveMessage = (rotationAssign: Row, enabled: boolean) => `${enabled ? 'Archive' : 'Un-archive'} the ${rotationConfig.item} rotation of ${rotationAssign.employee.name}?`;
  const askActive = (ids: number[], enabled: boolean, one?: Row) => setConfirm({
    kind: enabled ? 'archive' : 'unarchive', ids, message: one ? archiveMessage(one, enabled) : `${enabled ? 'Archive' : 'Un-archive'} the ${ids.length} selected assignment${ids.length === 1 ? '' : 's'}?`,
  });
  const askDelete = (ids: number[]) => setConfirm({
    kind: 'delete', ids, message: ids.length === 1 ? `Are you sure you want to delete this ${rotationConfig.noun.toLowerCase()}?` : `Are you sure you want to delete these ${ids.length} assignments?`,
  });
  /** The Actions menu works on the selected rows: only the ones the user may change in the open tab. */
  const bulk = (what: 'archive' | 'unarchive' | 'delete') => {
    const picked = sel.pickedRows.filter((pickedRow) => (what === 'delete' ? pickedRow.can.delete : pickedRow.can.archive));
    if (!sel.picked.length) return void toast.info('Select at least one assignment first.');
    if (!picked.length) return void toast.info(`You can't ${what} the selected assignments.`);
    if (what === 'delete') askDelete(picked.map((rotationAssign) => rotationAssign.id)); else askActive(picked.map((rotationAssign) => rotationAssign.id), what === 'archive');
  };

  const run = () => {
    if (!confirm) return;
    const { kind: action, ids } = confirm;
    setBusy(true);
    const done = action === 'delete'
      ? mutations.remove.mutateAsync(ids).then((result) => toast.success(result === 1 ? `${rotationConfig.noun} deleted.` : `${result} assignments deleted.`))
      : mutations.setActive.mutateAsync({ ids, active: action === 'unarchive' }).then(({ done: currentDone, skipped, errors }) => {
        if (currentDone) toast.success(`${currentDone} assignment${currentDone === 1 ? '' : 's'} ${action === 'archive' ? 'archived' : 'un-archived'}.`);
        // What stopped the others (e.g. the employee already has another active assignment).
        if (skipped && errors.length) toast.warning(errors.join(' '), { duration: 9000 });
      });
    void done.then(() => sel.clear()).catch((error: Error) => toast.error(error.message, { duration: 9000 })).finally(() => { setBusy(false); setConfirm(null); });
  };

  const primaryColumn: DataTableColumn<Row> = {
    key: 'employee', header: 'Employee', sortKey: 'employee', width: 195,
    cell: (rotationAssign) => <PersonCell person={rotationAssign.employee} />, text: (rotationAssign) => personLabel(rotationAssign.employee),
  };
  const allColumns: DataTableColumn<Row>[] = useMemo(() => [
    { key: 'rotation', header: rotationConfig.rotationLabel, sortKey: 'rotation', width: 175, text: (rotationAssign) => rotationAssign.rotation.name },
    { key: 'based_on', header: 'Based on', width: 100, text: (rotationAssign) => BASED_ON_LABEL[rotationAssign.based_on] },
    { key: 'rotate', header: 'Rotate', width: 165 },
    { key: 'start_date', header: 'Start Date', sortKey: 'start_date', width: 115, text: (rotationAssign) => formatDate(rotationAssign.start_date) },
    { key: 'current', header: rotationConfig.currentLabel, width: 135, text: (rotationAssign) => rotationAssign.current_item?.name ?? '-' },
    { key: 'next_switch', header: 'Next Switch', width: 115, text: (rotationAssign) => (rotationAssign.next_switch ? formatDate(rotationAssign.next_switch) : '-') },
    { key: 'next', header: rotationConfig.nextLabel, width: 135, text: (rotationAssign) => rotationAssign.next_item?.name ?? '-' },
  ], [rotationConfig]);

  const actions = (rotationAssign: Row) => (
    <>
      {rotationAssign.is_active
        ? <RowActionButton tone="danger" label="Archive" disabled={!rotationAssign.can.archive} className="disabled:opacity-40" onClick={() => askActive([rotationAssign.id], true, rotationAssign)}><Archive /></RowActionButton>
        : <RowActionButton tone="success" label="Un-Archive" disabled={!rotationAssign.can.archive} className="disabled:opacity-40" onClick={() => askActive([rotationAssign.id], false, rotationAssign)}><ArchiveRestore /></RowActionButton>}
      <RowActionButton label="Edit" disabled={!rotationAssign.can.edit} title={rotationAssign.is_active ? 'Edit' : 'Un-Archive it to edit'} className="disabled:opacity-40" onClick={() => setForm({ mode: 'edit', row: rotationAssign })}><SquarePen /></RowActionButton>
      <RowActionButton tone="danger" label="Delete" disabled={!rotationAssign.can.delete} className="disabled:opacity-40" onClick={() => askDelete([rotationAssign.id])}><Trash2 /></RowActionButton>
    </>
  );
  const showActions = allowed.edit || allowed.delete;
  const grouping = list.groupBy ? GROUP_BY[list.groupBy] : undefined;

  return (
    <ListPage<Row>
      title={rotationConfig.title} embedded columnsKey={rotationConfig.columnsKey}
      searchText={list.searchText} onSearch={list.setSearchText} onOpenFilter={() => list.setFilterOpen(true)} filters={chips} onRemoveFilter={list.removeFilter} onClearFilters={() => list.setFilters({})}
      toolbar={<BulkActionsMenu actions={[
        allowed.edit && { label: 'Archive', icon: <Archive className="size-4" />, disabled: !sel.picked.length, onSelect: () => bulk('archive') },
        allowed.edit && { label: 'Un-Archive', icon: <ArchiveRestore className="size-4" />, disabled: !sel.picked.length, onSelect: () => bulk('unarchive') },
        allowed.delete && { label: 'Delete', icon: <Trash2 className="size-4" />, tone: 'danger', disabled: !sel.picked.length, onSelect: () => bulk('delete') },
      ]} />}
      createLabel="Create" onCreate={allowed.create ? () => setForm({ mode: 'create' }) : undefined}
      tabs={(
        <>
          <RequestViewTabs<RotationAssignView> label={rotationConfig.title} views={views} value={chosenView} labels={VIEW_LABEL[kind]} onChange={(rotationAssignView) => { setView(rotationAssignView); sel.clear(); }} />
          {view && <p className="mx-1 mt-1 mb-2 text-xs text-text-soft">{NOTE[view]}</p>}
        </>
      )}
      quickFilters={<QuickFilters label="Status" items={STATUS_CHIPS} values={{ status: list.filters.status }} onToggle={(_key, value) => list.toggleStatus(value)} />}
      selectionBar={<SelectionBar total={sel.ids.length} selected={sel.picked.length} onSelectAll={sel.toggleAll} onClear={sel.clear} />}
      rows={rows} loading={query.isLoading} error={query.error} onRetry={() => void query.refetch()}
      primaryColumn={primaryColumn} columns={allColumns} sort={list.sort} onSort={list.toggleSort}
      selection={showActions ? { selected: sel.selected, onToggle: sel.toggle, onTogglePage: sel.toggleAll, label: (rotationAssign) => rotationAssign.employee.name } : undefined}
      groupBy={grouping && ((rotationAssign) => ({ key: grouping.of(rotationAssign), label: grouping.of(rotationAssign) }))} expandAll={!!list.search}
      rowActions={showActions ? actions : undefined} actionsWidth={showActions ? 128 : undefined} rowAccent={(rotationAssign) => STATUS_STYLE[rotationAssign.is_active ? 'active' : 'inactive'].edge} maxHeight="calc(100dvh - 360px)"
      emptyTitle={list.search || chips.length ? `No ${rotationConfig.noun.toLowerCase()}s match` : 'No records available at the moment'}
    >
      <RotationAssignFormDialog kind={kind} target={form} lockedEmployee={pinned} onClose={() => setForm(null)} />
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title={`Filter ${rotationConfig.title}`} sections={sections} values={list.filters}
        onApply={(filterValues) => { list.setFilters(filterValues); list.setFilterOpen(false); }} />
      <ActionDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)} busy={busy} message={confirm?.message ?? ''}
        confirmLabel={confirm ? { archive: 'Archive', unarchive: 'Un-Archive', delete: 'Delete' }[confirm.kind] : undefined} onConfirm={run} />
    </ListPage>
  );
}
