import { useMemo, useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useProjects } from '@/hooks/queries/project/useProjects';
import { useTasks } from '@/hooks/queries/project/useTasks';
import { useTimesheetMutations, useTimesheets, useTimesheetUsage } from '@/hooks/queries/project/useTimesheets';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { RowActionButton } from '@/components/common/DataTable';
import { FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { ListPage } from '@/components/common/ListPage';
import { Pagination } from '@/components/common/Pagination';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { useListValue } from '@/hooks/store/useListValue';
import { TIMESHEET_COLUMNS, TIMESHEET_PRIMARY_COLUMN, TIMESHEET_PROJECT_COLUMN, timesheetFilterSections } from '../constants/timesheet.columns';
import type { Timesheet } from '../types/timesheet.types';
import { TimesheetFormDialog, type TimesheetFormTarget } from '../components/TimesheetFormDialog';

const TIMESHEETS_LIVE = { topic: LIVE_TOPICS.project, queryKey: queryKeys.project.all } as const;
const COLUMNS = [TIMESHEET_PROJECT_COLUMN, ...TIMESHEET_COLUMNS];
type TimesheetView = 'own' | 'team';
const TAB_LABEL: Record<TimesheetView, string> = { own: 'My Timesheets', team: 'Team' };

/**
 * Project → Timesheets: hours logged against tasks (own tab = the entries you logged yourself, for HR too; a manager's Team tab adds
 * their project's and HR's the whole company's, read only). Inside an employee's own profile (`employeeId` given — the Timesheet tab only ever shows there, never on
 * someone else's profile) it works exactly like this page's own "My Timesheets": no tab split, full Log Time / Edit / Delete.
 */
export default function TimesheetsPage({ employeeId: profileOf }: { employeeId?: number } = {}) {
  useDocumentTitle('Timesheets');
  const embedded = profileOf !== undefined;
  const listKey = embedded ? `project.timesheets.profile.${profileOf}` : 'project.timesheets';
  const { can, scopeOf, isSuperAdmin } = usePermission();
  const [searchText, setSearchText] = useListValue<string>(listKey, 'search', '');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(listKey, search);
  const { filters } = list;
  const [form, setForm] = useState<TimesheetFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Timesheet | null>(null);
  const mutations = useTimesheetMutations();
  const usage = useTimesheetUsage(deleting?.id ?? null);

  // Anyone who may manage a project (a reporting manager or HR), or may view everyone's hours, gets a second "Team" tab, read only. The Super Admin already sees everything in one place, and the profile's own Timesheet tab is always just "own".
  const views: TimesheetView[] = embedded ? ['own'] : (!isSuperAdmin && (can(P.project.create) || scopeOf(P.timesheet.view) === 'all') ? ['own', 'team'] : ['own']);
  const [chosenView, setChosenView] = useListValue<TimesheetView>(listKey, 'tab', 'own');
  const view = views.includes(chosenView) ? chosenView : 'own';

  const timesheets = useTimesheets({
    search: search || undefined, project_id: filters.project_id ? Number(filters.project_id) : undefined, task_id: filters.task_id ? Number(filters.task_id) : undefined,
    date_from: filters.date_from || undefined, date_to: filters.date_to || undefined, view, page: list.page, per_page: list.perPage,
  }, can(P.timesheet.view));
  const projects = useProjects({ page: 1, per_page: 100 }, can(P.project.view));
  // The Filter's Task list: HR may filter by any task, everyone else by their own.
  const tasks = useTasks({ view: scopeOf(P.task.view) === 'all' ? 'team' : 'own', page: 1, per_page: 100 }, can(P.task.view));
  const sections = useMemo(
    () => timesheetFilterSections(
      (projects.data?.data ?? []).map((project) => ({ value: String(project.id), label: project.title })),
      (tasks.data?.data ?? []).map((task) => ({ value: String(task.id), label: task.title })),
    ),
    [projects.data, tasks.data],
  );
  const chips = describeFilters(sections, filters);
  const rows = timesheets.data?.data ?? [];
  const allowed = { create: can(P.timesheet.create), edit: can(P.timesheet.edit), delete: can(P.timesheet.delete) };

  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, {
      onSuccess: () => { toast.success('Timesheet entry deleted.'); setDeleting(null); setViewing(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<Timesheet>
      live={TIMESHEETS_LIVE} columnsKey={`${listKey}.${view}`} title="Timesheets" embedded={embedded} searchText={searchText} onSearch={setSearchText} onOpenFilter={() => list.setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => list.removeFilter(key)} onClearFilters={() => { list.setFilters({}); setSearchText(''); }}
      createLabel="Log Time" onCreate={allowed.create && view === 'own' ? () => setForm({ mode: 'create' }) : undefined}
      rows={rows} loading={timesheets.isPending} error={timesheets.isError ? (timesheets.error as Error) : null} onRetry={() => void timesheets.refetch()}
      primaryColumn={TIMESHEET_PRIMARY_COLUMN} columns={COLUMNS}
      emptyTitle={view === 'team' ? 'No hours logged in your projects yet' : 'No timesheet entries found'} onRowClick={(timesheet) => setViewing(timesheet.id)}
      tabs={views.length > 1 && (
        <Tabs value={view} onValueChange={(tabValue) => setChosenView(tabValue as TimesheetView)} className="mb-3">
          <TabsList look="sub" aria-label="Timesheets view">
            {views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      )}
      actionsWidth={20 + (Number(allowed.edit) + Number(allowed.delete)) * 32}
      rowActions={allowed.edit || allowed.delete ? (timesheet) => (
        <>
          {allowed.edit && timesheet.can.edit && <RowActionButton label={`Edit entry for ${timesheet.task_title}`} onClick={() => setForm({ mode: 'edit', timesheet })}><SquarePen /></RowActionButton>}
          {allowed.delete && timesheet.can.delete && <RowActionButton tone="danger" label={`Delete entry for ${timesheet.task_title}`} onClick={() => setDeleting(timesheet)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
      pagination={(timesheets.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={timesheets.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title="Filter Timesheets" sections={sections} values={filters} onApply={(values) => { list.setFilters(values); list.setFilterOpen(false); }} />
      {viewed && (
        <RecordDetailDialog title={viewed.task_title} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          heading={{ title: viewed.task_title, subtitle: viewed.project_title, look: 'record' }}
          facts={[
            ...factsFromColumns([TIMESHEET_PRIMARY_COLUMN, TIMESHEET_PROJECT_COLUMN, ...TIMESHEET_COLUMNS], viewed),
            { label: 'Note', value: viewed.note, wide: true },
          ]}
          actions={[
            allowed.edit && viewed.can.edit && { label: 'Edit', onClick: () => { setViewing(null); setForm({ mode: 'edit', timesheet: viewed }); } },
            allowed.delete && viewed.can.delete && { label: 'Delete', variant: 'destructive', onClick: () => setDeleting(viewed) },
          ]} />
      )}
      <TimesheetFormDialog target={form} onClose={() => setForm(null)} />
      <DeleteConfirmationDialog open={!!deleting} recordLabel={usage.data?.record_label ?? (deleting ? `${deleting.task_title} — ${deleting.date}` : '')}
        loading={usage.isPending} busy={mutations.remove.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
