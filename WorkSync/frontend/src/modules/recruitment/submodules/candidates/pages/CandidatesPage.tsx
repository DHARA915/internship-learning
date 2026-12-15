import { useMemo, useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useCandidateMutations, useCandidates, useCandidateUsage } from '@/hooks/queries/recruitment/useCandidates';
import { useRecruitments } from '@/hooks/queries/recruitment/useRecruitments';
import { useRecruitmentList } from '@/hooks/queries/recruitment/useRecruitmentLists';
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
import { sourceList } from '@/modules/recruitment';
import { InterviewsPanel } from '@/modules/recruitment/submodules/interviews/components/InterviewsPanel';
import { CandidateFormDialog, type CandidateFormTarget } from '../components/CandidateFormDialog';
import { CandidateNotesPanel } from '../components/CandidateNotesPanel';
import { CandidateSkillZonePanel } from '../components/CandidateSkillZonePanel';
import { CANDIDATE_COLUMNS, CANDIDATE_PRIMARY_COLUMN, candidateFilterSections } from '../constants/candidate.columns';
import { CANDIDATE_QUICK_FILTERS, CANDIDATE_STATUS } from '../constants/candidate.status';
import type { Candidate, CandidateStatus } from '../types/candidate.types';

const CANDIDATES_LIVE = { topic: LIVE_TOPICS.recruitment, queryKey: queryKeys.recruitment.all } as const;
const HIDDEN_COLUMNS = ['gender', 'dob', 'portfolio', 'address', 'referred_by'];

/**
 * Recruitment → Candidates: people who applied for a recruitment. "own" (a reporting manager) sees only candidates in the stages they manage; create, edit and
 * delete are HR only. A details window embeds the candidate's Notes and Skill Zone.
 */
export default function CandidatesPage() {
  useDocumentTitle('Candidates');
  const { can } = usePermission();
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(search);
  const { filters } = list;
  const [form, setForm] = useState<CandidateFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Candidate | null>(null);
  const mutations = useCandidateMutations();
  const usage = useCandidateUsage(deleting?.id ?? null);

  const candidates = useCandidates({
    search: search || undefined, recruitment_id: filters.recruitment_id || undefined, status: (filters.status as CandidateStatus) || undefined,
    source_id: filters.source_id || undefined, page: list.page, per_page: list.perPage,
  }, can(P.candidate.view));
  const recruitments = useRecruitments({ page: 1, per_page: 100 }, can(P.recruitment.view));
  const sources = useRecruitmentList(sourceList, {}, can(P.recruitmentConfig.view));
  const sections = useMemo(() => candidateFilterSections(
    (recruitments.data?.data ?? []).map((recruitment) => ({ value: String(recruitment.id), label: recruitment.title })),
    (sources.data ?? []).map((source) => ({ value: String(source.id), label: source.name })),
  ), [recruitments.data, sources.data]);
  const chips = describeFilters(sections, filters);
  const rows = candidates.data?.data ?? [];
  const allowed = { create: can(P.candidate.create), edit: can(P.candidate.edit), delete: can(P.candidate.delete) };

  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, {
      onSuccess: () => { toast.success(`"${deleting.name}" deleted.`); setDeleting(null); setViewing(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<Candidate>
      live={CANDIDATES_LIVE} columnsKey="recruitment.candidates" hiddenColumns={HIDDEN_COLUMNS} title="Candidates" searchText={searchText} onSearch={setSearchText} onOpenFilter={() => list.setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => list.removeFilter(key)} onClearFilters={() => { list.setFilters({}); setSearchText(''); }}
      createLabel="Add Candidate" onCreate={allowed.create ? () => setForm({ mode: 'create' }) : undefined}
      rows={rows} loading={candidates.isPending} error={candidates.isError ? (candidates.error as Error) : null} onRetry={() => void candidates.refetch()}
      primaryColumn={CANDIDATE_PRIMARY_COLUMN} columns={CANDIDATE_COLUMNS} rowAccent={(candidate) => STATE_LOOK[CANDIDATE_STATUS[candidate.status].state].edge}
      emptyTitle="No candidates found" onRowClick={(candidate) => setViewing(candidate.id)}
      quickFilters={<QuickFilters label="Status" items={CANDIDATE_QUICK_FILTERS} values={filters} onToggle={list.toggleFilter} />}
      actionsWidth={20 + (Number(allowed.edit) + Number(allowed.delete)) * 32}
      rowActions={allowed.edit || allowed.delete ? (candidate) => (
        <>
          {allowed.edit && <RowActionButton label={`Edit ${candidate.name}`} onClick={() => setForm({ mode: 'edit', row: candidate })}><SquarePen /></RowActionButton>}
          {allowed.delete && <RowActionButton tone="danger" label={`Delete ${candidate.name}`} onClick={() => setDeleting(candidate)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
      pagination={(candidates.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={candidates.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title="Filter Candidates" sections={sections} values={filters} onApply={(values) => { list.setFilters(values); list.setFilterOpen(false); }} />
      {viewed && (
        <RecordDetailDialog title={viewed.name} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([CANDIDATE_PRIMARY_COLUMN, ...CANDIDATE_COLUMNS], viewed)}
          actions={[
            allowed.edit && { label: 'Edit', onClick: () => { setViewing(null); setForm({ mode: 'edit', row: viewed }); } },
            allowed.delete && { label: 'Delete', variant: 'destructive' as const, onClick: () => setDeleting(viewed) },
          ]}>
          <div className="grid gap-4">
            <p className="text-sm">
              <a href={viewed.resume_url} target="_blank" rel="noreferrer" className="text-primary hover:underline">View resume</a>
              {viewed.cover_note && <span className="mt-1 block text-text-soft">{viewed.cover_note}</span>}
            </p>
            {viewed.status === 'rejected' && viewed.rejection_reason_name && (
              <p className="text-sm text-text-soft">Rejection reason: <span className="text-text">{viewed.rejection_reason_name}</span></p>
            )}
            <CandidateNotesPanel candidateId={viewed.id} canEdit={allowed.edit} />
            <CandidateSkillZonePanel candidateId={viewed.id} canEdit={allowed.edit} />
            {can(P.interview.view) && <InterviewsPanel candidateId={viewed.id} candidateName={viewed.name} canSchedule={can(P.interview.create)} />}
          </div>
        </RecordDetailDialog>
      )}
      <CandidateFormDialog target={form} onClose={() => setForm(null)} canEdit={allowed.edit} />
      <DeleteConfirmationDialog open={!!deleting} recordLabel={usage.data?.record_label ?? deleting?.name ?? ''}
        loading={usage.isPending} busy={mutations.remove.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
