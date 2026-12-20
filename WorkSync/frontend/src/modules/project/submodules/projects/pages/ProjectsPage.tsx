import { useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useProjectMutations, useProjects, useProjectUsage } from '@/hooks/queries/project/useProjects';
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
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { useListValue } from '@/hooks/store/useListValue';
import { PROJECT_COLUMNS, PROJECT_PRIMARY_COLUMN, projectFilterSections } from '../constants/project.columns';
import { PROJECT_QUICK_FILTERS, PROJECT_STATUS } from '../constants/project.status';
import type { Project, ProjectStatus } from '../types/project.types';
import { ProjectFormDialog, type ProjectFormTarget } from '../components/ProjectFormDialog';

const PROJECTS_LIVE = { topic: LIVE_TOPICS.project, queryKey: queryKeys.project.all } as const;
const LIST_KEY = 'project.projects';

/** Project → Projects: every project the viewer may see (their own, or every one for HR), with its dates, status and members. */
export default function ProjectsPage() {
  useDocumentTitle('Projects');
  const { can } = usePermission();
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(LIST_KEY, search);
  const { filters } = list;
  const [form, setForm] = useState<ProjectFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);
  const mutations = useProjectMutations();
  const usage = useProjectUsage(deleting?.id ?? null);

  const projects = useProjects({ search: search || undefined, status: (filters.status as ProjectStatus) || undefined, page: list.page, per_page: list.perPage }, can(P.project.view));
  const chips = describeFilters(projectFilterSections, filters);
  const rows = projects.data?.data ?? [];
  const allowed = { create: can(P.project.create), edit: can(P.project.edit), delete: can(P.project.delete) };

  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, {
      onSuccess: () => { toast.success(`"${deleting.title}" deleted.`); setDeleting(null); setViewing(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<Project>
      live={PROJECTS_LIVE} columnsKey="project.projects" title="Projects" searchText={searchText} onSearch={setSearchText} onOpenFilter={() => list.setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => list.removeFilter(key)} onClearFilters={() => { list.setFilters({}); setSearchText(''); }}
      createLabel="Create Project" onCreate={allowed.create ? () => setForm({ mode: 'create' }) : undefined}
      rows={rows} loading={projects.isPending} error={projects.isError ? (projects.error as Error) : null} onRetry={() => void projects.refetch()}
      primaryColumn={PROJECT_PRIMARY_COLUMN} columns={PROJECT_COLUMNS} rowAccent={(project) => STATE_LOOK[PROJECT_STATUS[project.status].state].edge}
      emptyTitle="No projects found" onRowClick={(project) => setViewing(project.id)}
      quickFilters={<QuickFilters label="Status" items={PROJECT_QUICK_FILTERS} values={filters} onToggle={list.toggleFilter} />}
      actionsWidth={20 + (Number(allowed.edit) + Number(allowed.delete)) * 32}
      rowActions={allowed.edit || allowed.delete ? (project) => (
        <>
          {allowed.edit && <RowActionButton label={`Edit ${project.title}`} onClick={() => setForm({ mode: 'edit', project })}><SquarePen /></RowActionButton>}
          {allowed.delete && <RowActionButton tone="danger" label={`Delete ${project.title}`} onClick={() => setDeleting(project)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
      pagination={(projects.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={projects.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title="Filter Projects" sections={projectFilterSections} values={filters} onApply={(values) => { list.setFilters(values); list.setFilterOpen(false); }} />
      {viewed && (
        <RecordDetailDialog title={viewed.title} size="xl" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={[
            ...factsFromColumns([PROJECT_PRIMARY_COLUMN, ...PROJECT_COLUMNS], viewed),
            { label: 'Managers', value: viewed.manager_ids.length ? String(viewed.manager_ids.length) : 'No managers assigned' },
            { label: 'Description', value: viewed.description, wide: true },
          ]}
          actions={[
            allowed.edit && { label: 'Edit', onClick: () => { setViewing(null); setForm({ mode: 'edit', project: viewed }); } },
            allowed.delete && { label: 'Delete', variant: 'destructive', onClick: () => setDeleting(viewed) },
          ]} />
      )}
      <ProjectFormDialog target={form} onClose={() => setForm(null)} />
      <DeleteConfirmationDialog open={!!deleting} recordLabel={usage.data?.record_label ?? deleting?.title ?? ''}
        loading={usage.isPending} busy={mutations.remove.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
