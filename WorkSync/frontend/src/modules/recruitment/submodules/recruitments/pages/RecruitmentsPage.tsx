import { useMemo, useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useRecruitmentMutations, useRecruitments, useRecruitmentUsage } from '@/hooks/queries/recruitment/useRecruitments';
import { useOpenJobs } from '@/hooks/queries/recruitment/useOpenJobs';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { RowActionButton } from '@/components/common/DataTable';
import { FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { ListPage } from '@/components/common/ListPage';
import { Pagination } from '@/components/common/Pagination';
import { QuickFilters } from '@/components/common/QuickFilters';
import { STATE_LOOK } from '@/components/common/stateColors';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { RECRUITMENT_COLUMNS, RECRUITMENT_JOB_COLUMN, RECRUITMENT_PRIMARY_COLUMN, recruitmentFilterSections } from '../constants/recruitment.columns';
import { RECRUITMENT_QUICK_FILTERS, RECRUITMENT_STATUS } from '../constants/recruitment.status';
import type { Recruitment, RecruitmentStatus } from '../types/recruitment.types';
import { RecruitmentFormDialog, type RecruitmentFormTarget } from '../components/RecruitmentFormDialog';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { recruitmentDetail } from '../constants/recruitment.detail';
import { RecruitmentStagesPanel } from '../components/RecruitmentStagesPanel';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'recruitment.recruitments';

const RECRUITMENTS_LIVE = { topic: LIVE_TOPICS.recruitment, queryKey: queryKeys.recruitment.all } as const;
const COLUMNS = [RECRUITMENT_JOB_COLUMN, ...RECRUITMENT_COLUMNS];

/**
 * Recruitment → Recruitments: every hiring drive across every Open Job, in one place. "Open Recruitment" here is the same form as in a job's own panel, with a
 * dropdown of the open jobs that have no recruitment yet; its pipeline stages are written in that form. The detail window shows the same stages panel as the
 * one nested inside Open Jobs.
 */
export default function RecruitmentsPage() {
  useDocumentTitle('Recruitments');
  const { can } = usePermission();
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(LIST_KEY, search);
  const { filters } = list;
  const [form, setForm] = useState<RecruitmentFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Recruitment | null>(null);
  const mutations = useRecruitmentMutations();
  const usage = useRecruitmentUsage(deleting?.id ?? null);

  const recruitments = useRecruitments({
    search: search || undefined, status: (filters.status as RecruitmentStatus) || undefined, open_job_id: filters.open_job_id || undefined,
    page: list.page, per_page: list.perPage,
  }, can(P.recruitment.view));
  const jobs = useOpenJobs({ page: 1, per_page: 100 }, can(P.openJob.view));
  const sections = useMemo(() => recruitmentFilterSections((jobs.data?.data ?? []).map((job) => ({ value: String(job.id), label: job.title }))), [jobs.data]);
  const chips = describeFilters(sections, filters);
  const rows = recruitments.data?.data ?? [];
  const allowed = { create: can(P.recruitment.create), edit: can(P.recruitment.edit), delete: can(P.recruitment.delete) };

  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, {
      onSuccess: () => { toast.success(`"${deleting.title}" deleted.`); setDeleting(null); setViewing(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<Recruitment>
      live={RECRUITMENTS_LIVE} columnsKey="recruitment.recruitments" title="Recruitments" searchText={searchText} onSearch={setSearchText} onOpenFilter={() => list.setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => list.removeFilter(key)} onClearFilters={() => { list.setFilters({}); setSearchText(''); }}
      createLabel="Open Recruitment" onCreate={allowed.create ? () => setForm({ mode: 'create', job: null }) : undefined}
      rows={rows} loading={recruitments.isPending} error={recruitments.isError ? (recruitments.error as Error) : null} onRetry={() => void recruitments.refetch()}
      primaryColumn={RECRUITMENT_PRIMARY_COLUMN} columns={COLUMNS} rowAccent={(recruitment) => STATE_LOOK[RECRUITMENT_STATUS[recruitment.status].state].edge}
      emptyTitle="No recruitments found" onRowClick={(recruitment) => setViewing(recruitment.id)}
      quickFilters={<QuickFilters label="Status" items={RECRUITMENT_QUICK_FILTERS} values={filters} onToggle={list.toggleFilter} />}
      actionsWidth={20 + (Number(allowed.edit) + Number(allowed.delete)) * 32}
      rowActions={allowed.edit || allowed.delete ? (recruitment) => (
        <>
          {allowed.edit && <RowActionButton label={`Edit ${recruitment.title}`} onClick={() => setForm({ mode: 'edit', recruitment })}><SquarePen /></RowActionButton>}
          {allowed.delete && <RowActionButton tone="danger" label={`Delete ${recruitment.title}`} onClick={() => setDeleting(recruitment)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
      pagination={(recruitments.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={recruitments.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title="Filter Recruitments" sections={sections} values={filters} onApply={(values) => { list.setFilters(values); list.setFilterOpen(false); }} />
      {viewed && (
        <RecordDetailDialog title={viewed.title} size="xl" layout="stacked" onClose={() => setViewing(null)}
          {...recruitmentDetail(viewed, allowed, { onEdit: () => { setViewing(null); setForm({ mode: 'edit', recruitment: viewed }); }, onDelete: () => setDeleting(viewed) })}>
          <RecruitmentStagesPanel recruitmentId={viewed.id} />
        </RecordDetailDialog>
      )}
      <RecruitmentFormDialog target={form} onClose={() => setForm(null)} />
      <DeleteConfirmationDialog open={!!deleting} recordLabel={usage.data?.record_label ?? deleting?.title ?? ''}
        loading={usage.isPending} busy={mutations.remove.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
