import { useMemo, useState } from 'react';
import { Megaphone, MegaphoneOff, SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useOpenJobMutations, useOpenJobs } from '@/hooks/queries/recruitment/useOpenJobs';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton } from '@/components/common/DataTable';
import { FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { ListPage } from '@/components/common/ListPage';
import { Pagination } from '@/components/common/Pagination';
import { QuickFilters } from '@/components/common/QuickFilters';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { STATE_LOOK } from '@/components/common/stateColors';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { RecruitmentsPanel } from '../../recruitments/components/RecruitmentsPanel';
import { OpenJobFormDialog, type OpenJobFormTarget } from '../components/OpenJobFormDialog';
import { OPEN_JOB_COLUMNS, OPEN_JOB_PRIMARY_COLUMN, openJobFilterSections } from '../constants/openJob.columns';
import { OPEN_JOB_QUICK_FILTERS, OPEN_JOB_STATUS } from '../constants/openJob.status';
import type { OpenJob, OpenJobStatus } from '../types/openJob.types';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'recruitment.open-jobs';

const OPEN_JOBS_LIVE = { topic: LIVE_TOPICS.recruitment, queryKey: queryKeys.recruitment.all } as const;

/** Shown on request through the column chooser; the rest fit one screen. */
const HIDDEN_COLUMNS = ['experience', 'salary'];

/**
 * Recruitment → Open Jobs: the vacancies, before a recruitment (hiring drive) is opened for one. Quick filters Draft / Open / Closed, the Filter drawer,
 * and a details window. HR executive creates, edits and publishes; HR manager and Admin also delete.
 */
export default function OpenJobsPage() {
  useDocumentTitle('Open Jobs');
  const { can } = usePermission();
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(LIST_KEY, search);
  const { filters } = list;
  const [form, setForm] = useState<OpenJobFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<OpenJob | null>(null);
  const mutations = useOpenJobMutations();

  const jobs = useOpenJobs({
    search: search || undefined, status: (filters.status as OpenJobStatus) || undefined, is_published: (filters.is_published as 'true' | 'false') || undefined,
    department_id: filters.department_id || undefined, job_position_id: filters.job_position_id || undefined,
    employment_type: filters.employment_type as never, closing_from: filters.closing_from || undefined, closing_to: filters.closing_to || undefined,
    page: list.page, per_page: list.perPage,
  }, can(P.openJob.view));
  const lookups = useEmployeeLookups();
  const sections = useMemo(() => openJobFilterSections(
    (lookups.data?.departments ?? []).map((department) => ({ value: String(department.id), label: department.name })),
    (lookups.data?.jobPositions ?? []).map((position) => ({ value: String(position.id), label: position.name })),
  ), [lookups.data]);
  const chips = describeFilters(sections, filters);
  const rows = jobs.data?.data ?? [];
  const allowed = { create: can(P.openJob.create), edit: can(P.openJob.edit), publish: can(P.openJob.publish), delete: can(P.openJob.delete) };
  const recruitmentPerms = { create: can(P.recruitment.create), edit: can(P.recruitment.edit), delete: can(P.recruitment.delete) };

  const togglePublish = (job: OpenJob) => mutations.setPublished.mutate({ id: job.id, isPublished: !job.is_published }, {
    onSuccess: () => toast.success(job.is_published ? `"${job.title}" is off the careers page.` : `"${job.title}" is published on the careers page.`),
    onError: (error) => toast.error(error.message),
  });
  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, {
      onSuccess: () => { toast.success(`"${deleting.title}" deleted.`); setDeleting(null); setViewing(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<OpenJob>
      live={OPEN_JOBS_LIVE} columnsKey="recruitment.open-jobs" hiddenColumns={HIDDEN_COLUMNS} title="Open Jobs" searchText={searchText} onSearch={setSearchText} onOpenFilter={() => list.setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => (key === 'closing_from' ? list.removeRange('closing_from', 'closing_to') : list.removeFilter(key))} onClearFilters={() => { list.setFilters({}); setSearchText(''); }}
      createLabel="Create" onCreate={allowed.create ? () => setForm({ mode: 'create' }) : undefined}
      rows={rows} loading={jobs.isPending} error={jobs.isError ? (jobs.error as Error) : null} onRetry={() => void jobs.refetch()}
      primaryColumn={OPEN_JOB_PRIMARY_COLUMN} columns={OPEN_JOB_COLUMNS} rowAccent={(job) => STATE_LOOK[OPEN_JOB_STATUS[job.status].state].edge} emptyTitle="No jobs found" onRowClick={(job) => setViewing(job.id)}
      quickFilters={<QuickFilters label="Status" items={OPEN_JOB_QUICK_FILTERS} values={filters} onToggle={list.toggleFilter} />}
      actionsWidth={20 + (Number(allowed.edit) + Number(allowed.publish) + Number(allowed.delete)) * 32}
      rowActions={allowed.edit || allowed.publish || allowed.delete ? (job) => (
        <>
          {allowed.edit && <RowActionButton label={`Edit ${job.title}`} onClick={() => setForm({ mode: 'edit', job })}><SquarePen /></RowActionButton>}
          {allowed.publish && job.status === 'open' && (
            <RowActionButton tone={job.is_published ? 'danger' : 'success'} label={job.is_published ? `Unpublish ${job.title}` : `Publish ${job.title}`} onClick={() => togglePublish(job)}>
              {job.is_published ? <MegaphoneOff /> : <Megaphone />}
            </RowActionButton>
          )}
          {allowed.delete && <RowActionButton tone="danger" label={`Delete ${job.title}`} onClick={() => setDeleting(job)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
      pagination={(jobs.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={jobs.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title="Filter Open Jobs" sections={sections} values={filters} onApply={(values) => { list.setFilters(values); list.setFilterOpen(false); }} />
      {viewed && (
        <RecordDetailDialog title={viewed.title} size="xl" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([OPEN_JOB_PRIMARY_COLUMN, ...OPEN_JOB_COLUMNS], viewed)}
          actions={[
            allowed.edit && { label: 'Edit', onClick: () => { setViewing(null); setForm({ mode: 'edit', job: viewed }); } },
            allowed.publish && viewed.status === 'open' && { label: viewed.is_published ? 'Unpublish' : 'Publish', variant: 'outline' as const, onClick: () => togglePublish(viewed) },
            allowed.delete && { label: 'Delete', variant: 'destructive' as const, onClick: () => setDeleting(viewed) },
          ]}>
          {can(P.recruitment.view) && (
            <RecruitmentsPanel
              openJobId={viewed.id} jobOpen={viewed.status === 'open'} jobTitle={viewed.title} jobVacancies={viewed.vacancies} jobClosingDate={viewed.closing_date}
              can={recruitmentPerms}
            />
          )}
        </RecordDetailDialog>
      )}
      <OpenJobFormDialog target={form} canPublish={allowed.publish} onClose={() => setForm(null)} />
      <ActionDialog open={!!deleting} confirmLabel="Delete" busy={mutations.remove.isPending} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)}
        message={deleting ? `Are you sure you want to delete "${deleting.title}"? This cannot be undone.` : ''} />
    </ListPage>
  );
}
