import { useMemo, useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useProjects } from '@/hooks/queries/project/useProjects';
import { useMilestoneMutations, useMilestones, useMilestoneUsage } from '@/hooks/queries/project/useMilestones';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { RowActionButton } from '@/components/common/DataTable';
import { FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { ListPage } from '@/components/common/ListPage';
import { Pagination } from '@/components/common/Pagination';
import { QuickFilters } from '@/components/common/QuickFilters';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { STATE_LOOK } from '@/components/common/stateColors';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { useListValue } from '@/hooks/store/useListValue';
import { MILESTONE_COLUMNS, MILESTONE_PRIMARY_COLUMN, MILESTONE_PROJECT_COLUMN, milestoneFilterSections } from '../constants/milestone.columns';
import { MILESTONE_QUICK_FILTERS, MILESTONE_STATUS } from '../constants/milestone.status';
import type { Milestone, MilestoneStatus } from '../types/milestone.types';
import { MilestoneFormDialog, type MilestoneFormTarget } from '../components/MilestoneFormDialog';

const MILESTONES_LIVE = { topic: LIVE_TOPICS.project, queryKey: queryKeys.project.all } as const;
const COLUMNS = [MILESTONE_PROJECT_COLUMN, ...MILESTONE_COLUMNS];
const LIST_KEY = 'project.milestones';
type MilestoneView = 'own' | 'team';
const TAB_LABEL: Record<MilestoneView, string> = { own: 'My Milestones', team: 'Team Milestones' };

/**
 * Project → Milestones: "My Milestones" is every milestone of a project the viewer belongs to (nothing is hidden between members); a
 * project's own manager (or HR) also gets a "Team Milestones" tab, narrowed to only the projects they manage. The Super Admin sees
 * everything in one place and gets no tab split.
 */
export default function MilestonesPage() {
  useDocumentTitle('Milestones');
  const { can, isSuperAdmin } = usePermission();
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(LIST_KEY, search);
  const { filters } = list;
  const [form, setForm] = useState<MilestoneFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Milestone | null>(null);
  const mutations = useMilestoneMutations();
  const usage = useMilestoneUsage(deleting?.id ?? null);

  // Only someone who may manage a project at all (a reporting manager or HR) gets the Team tab; the Super Admin gets no tab split.
  const views: MilestoneView[] = !isSuperAdmin && can(P.project.create) ? ['own', 'team'] : ['own'];
  const [chosenView, setChosenView] = useListValue<MilestoneView>(LIST_KEY, 'tab', 'own');
  const view = views.includes(chosenView) ? chosenView : 'own';

  const milestones = useMilestones({
    search: search || undefined, project_id: filters.project_id ? Number(filters.project_id) : undefined,
    status: (filters.status as MilestoneStatus) || undefined, view, page: list.page, per_page: list.perPage,
  }, can(P.milestone.view));
  const projects = useProjects({ page: 1, per_page: 100 }, can(P.project.view));
  const sections = useMemo(() => milestoneFilterSections((projects.data?.data ?? []).map((project) => ({ value: String(project.id), label: project.title }))), [projects.data]);
  const chips = describeFilters(sections, filters);
  const rows = milestones.data?.data ?? [];
  const allowed = { create: can(P.milestone.create), edit: can(P.milestone.edit), delete: can(P.milestone.delete) };

  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, {
      onSuccess: () => { toast.success(`"${deleting.title}" deleted.`); setDeleting(null); setViewing(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<Milestone>
      live={MILESTONES_LIVE} columnsKey={`project.milestones.${view}`} title="Milestones" searchText={searchText} onSearch={setSearchText} onOpenFilter={() => list.setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => list.removeFilter(key)} onClearFilters={() => { list.setFilters({}); setSearchText(''); }}
      createLabel="Create Milestone" onCreate={allowed.create ? () => setForm({ mode: 'create' }) : undefined}
      rows={rows} loading={milestones.isPending} error={milestones.isError ? (milestones.error as Error) : null} onRetry={() => void milestones.refetch()}
      primaryColumn={MILESTONE_PRIMARY_COLUMN} columns={COLUMNS} rowAccent={(milestone) => STATE_LOOK[MILESTONE_STATUS[milestone.status].state].edge}
      emptyTitle={view === 'team' ? 'No milestones in the projects you manage yet' : 'No milestones found'} onRowClick={(milestone) => setViewing(milestone.id)}
      tabs={views.length > 1 && (
        <Tabs value={view} onValueChange={(tabValue) => setChosenView(tabValue as MilestoneView)} className="mb-3">
          <TabsList look="sub" aria-label="Milestones view">
            {views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}
          </TabsList>
        </Tabs>
      )}
      quickFilters={<QuickFilters label="Status" items={MILESTONE_QUICK_FILTERS} values={filters} onToggle={list.toggleFilter} />}
      actionsWidth={20 + (Number(allowed.edit) + Number(allowed.delete)) * 32}
      rowActions={allowed.edit || allowed.delete ? (milestone) => (
        <>
          {allowed.edit && milestone.can.edit && <RowActionButton label={`Edit ${milestone.title}`} onClick={() => setForm({ mode: 'edit', milestone })}><SquarePen /></RowActionButton>}
          {allowed.delete && milestone.can.delete && <RowActionButton tone="danger" label={`Delete ${milestone.title}`} onClick={() => setDeleting(milestone)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
      pagination={(milestones.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={milestones.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title="Filter Milestones" sections={sections} values={filters} onApply={(values) => { list.setFilters(values); list.setFilterOpen(false); }} />
      {viewed && (
        <RecordDetailDialog title={viewed.title} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          heading={{ title: viewed.title, subtitle: viewed.project_title, look: 'record' }}
          facts={[
            ...factsFromColumns([MILESTONE_PRIMARY_COLUMN, ...MILESTONE_COLUMNS], viewed),
            { label: 'Description', value: viewed.description, wide: true },
          ]}
          actions={[
            allowed.edit && viewed.can.edit && { label: 'Edit', onClick: () => { setViewing(null); setForm({ mode: 'edit', milestone: viewed }); } },
            allowed.delete && viewed.can.delete && { label: 'Delete', variant: 'destructive', onClick: () => setDeleting(viewed) },
          ]} />
      )}
      <MilestoneFormDialog target={form} onClose={() => setForm(null)} />
      <DeleteConfirmationDialog open={!!deleting} recordLabel={usage.data?.record_label ?? deleting?.title ?? ''}
        loading={usage.isPending} busy={mutations.remove.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
