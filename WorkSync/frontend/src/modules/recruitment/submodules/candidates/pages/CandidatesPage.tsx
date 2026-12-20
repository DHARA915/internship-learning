import { useMemo, useState } from 'react';
import { CircleArrowRight, SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useDebounce } from '@/hooks/common/useDebounce';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useCandidateFilterOptions, useCandidateMutations, useCandidates, useCandidateUsage } from '@/hooks/queries/recruitment/useCandidates';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RejectCandidateDialog, type RejectTarget } from '../../pipeline/components/RejectCandidateDialog';
import { DeleteConfirmationDialog } from '@/components/common/DeleteConfirmationDialog';
import { RowActionButton, RowActionSpacer } from '@/components/common/DataTable';
import { FilterDrawer, describeFilters } from '@/components/common/FilterDrawer';
import { ListPage } from '@/components/common/ListPage';
import { Pagination } from '@/components/common/Pagination';
import { QuickFilters } from '@/components/common/QuickFilters';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav, factsFromColumns } from '@/components/common/recordDetail';
import { STATE_LOOK, STATE_TONE } from '@/components/common/stateColors';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { usePipelineMutations } from '@/modules/recruitment/submodules/pipeline/hooks/usePipeline';
import { InterviewsPanel } from '@/modules/recruitment/submodules/interviews/components/InterviewsPanel';
import { CandidateFormDialog, type CandidateFormTarget } from '../components/CandidateFormDialog';
import { CandidateNotesPanel } from '../components/CandidateNotesPanel';
import { CandidateSkillZonePanel } from '../components/CandidateSkillZonePanel';
import { CANDIDATE_COLUMNS, CANDIDATE_PRIMARY_COLUMN, candidateFilterSections } from '../constants/candidate.columns';
import { APPLIED_VIA_QUICK_FILTERS, CANDIDATE_QUICK_FILTERS, CANDIDATE_STATUS } from '../constants/candidate.status';
import type { Candidate, CandidateAppliedVia, CandidateStatus } from '../types/candidate.types';
import { useListValue } from '@/hooks/store/useListValue';

const LIST_KEY = 'recruitment.candidates';

const SUMMARY_KEYS = ['recruitment', 'stage', 'source', 'applied_via', 'applied_on'];
const PERSONAL_KEYS = ['email', 'phone', 'gender', 'dob', 'portfolio', 'address', 'referred_by'];
const byKeys = (keys: string[]) => CANDIDATE_COLUMNS.filter((column) => keys.includes(column.key));

const CANDIDATES_LIVE = { topic: LIVE_TOPICS.recruitment, queryKey: queryKeys.recruitment.all } as const;
const HIDDEN_COLUMNS = ['gender', 'dob', 'portfolio', 'address', 'referred_by'];

/** Why a candidate's details cannot be edited (shown above them), or nothing when they can or the viewer could never edit. */
function readOnlyNote(candidate: Candidate, mayEditAny: boolean): string | null {
  if (candidate.can.edit) return null;
  if (candidate.applied_via === 'public') return "Applied through the careers page: these details are the applicant's own and can't be edited. You can still move them through the pipeline, add notes and keep them in a skill zone.";
  return mayEditAny ? 'Added by another HR account: only they can edit these details. You can still move this candidate, add notes and keep them in a skill zone.' : null;
}

/**
 * Recruitment → Candidates: people who applied for a recruitment. "own" (a reporting manager) sees only candidates in the stages they manage; create, edit and
 * delete are HR only. A details window embeds the candidate's Notes and Skill Zone.
 */
export default function CandidatesPage() {
  useDocumentTitle('Candidates');
  const { can } = usePermission();
  const [searchText, setSearchText] = useListValue<string>(LIST_KEY, 'search', '');
  const search = useDebounce(searchText.trim(), 300);
  const list = useListFilters(LIST_KEY, search);
  const { filters } = list;
  const [form, setForm] = useState<CandidateFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Candidate | null>(null);
  const [advancing, setAdvancing] = useState<Candidate | null>(null);
  const [rejecting, setRejecting] = useState<RejectTarget | null>(null);
  const [withdrawing, setWithdrawing] = useState<Candidate | null>(null);
  const { moveCandidate, withdrawCandidate } = usePipelineMutations();
  const mutations = useCandidateMutations();
  const usage = useCandidateUsage(deleting?.id ?? null);

  const candidates = useCandidates({
    search: search || undefined, recruitment_id: filters.recruitment_id || undefined, status: (filters.status as CandidateStatus) || undefined,
    source_id: filters.source_id || undefined, applied_via: (filters.applied_via as CandidateAppliedVia) || undefined, page: list.page, per_page: list.perPage,
  }, can(P.candidate.view));
  const filterOptions = useCandidateFilterOptions(can(P.candidate.view));
  const sections = useMemo(() => candidateFilterSections(
    (filterOptions.data?.recruitments ?? []).map((recruitment) => ({ value: String(recruitment.id), label: recruitment.title })),
    (filterOptions.data?.sources ?? []).map((source) => ({ value: String(source.id), label: source.name })),
  ), [filterOptions.data]);
  const chips = describeFilters(sections, filters);
  const rows = candidates.data?.data ?? [];
  const allowed = { create: can(P.candidate.create), edit: can(P.candidate.edit), delete: can(P.candidate.delete), move: can(P.recruitmentPipeline.edit) };

  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, {
      onSuccess: () => { toast.success(`"${deleting.name}" deleted.`); setDeleting(null); setViewing(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  /** Moves the candidate to their next stage through the pipeline's own move (the same locking and rules as the board); the server's 409 says if someone moved them first. */
  const advance = () => {
    if (!advancing?.next_stage) return;
    const { next_stage: next, name } = advancing;
    moveCandidate.mutate({ candidateId: advancing.id, body: { stage_id: next.id, from_stage_id: advancing.stage_id } }, {
      onSuccess: () => { toast.success(next.stage_type === 'hired' ? `"${name}" hired.` : `"${name}" moved to ${next.name}.`); setAdvancing(null); },
      onError: (error) => { toast.error(error.message); setAdvancing(null); },
    });
  };

  /** The applicant withdrew: the candidacy is closed as Withdrawn (the stage's manager, a recruitment manager or HR may mark it; the server checks the same rule). */
  const withdraw = () => {
    if (!withdrawing) return;
    const { name } = withdrawing;
    withdrawCandidate.mutate(withdrawing.id, {
      onSuccess: () => { toast.success(`"${name}" marked as withdrawn.`); setWithdrawing(null); },
      onError: (error) => { toast.error(error.message); setWithdrawing(null); },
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
      quickFilters={(
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <QuickFilters label="Status" items={CANDIDATE_QUICK_FILTERS} values={filters} onToggle={list.toggleFilter} />
          <QuickFilters label="Applied Via" items={APPLIED_VIA_QUICK_FILTERS} values={filters} onToggle={list.toggleFilter} />
        </div>
      )}
      actionsWidth={20 + (Number(allowed.edit) + Number(allowed.delete) + Number(allowed.move)) * 32}
      rowActions={allowed.edit || allowed.delete || allowed.move ? (candidate) => (
        <>
          {allowed.move && (candidate.can.move_next && candidate.next_stage
            ? <RowActionButton label={`Move ${candidate.name} to ${candidate.next_stage.name}`} onClick={() => setAdvancing(candidate)}><CircleArrowRight /></RowActionButton>
            : <RowActionSpacer />)}
          {allowed.edit && (candidate.can.edit
            ? <RowActionButton label={`Edit ${candidate.name}`} onClick={() => setForm({ mode: 'edit', row: candidate })}><SquarePen /></RowActionButton>
            : <RowActionSpacer />)}
          {allowed.delete && <RowActionButton tone="danger" label={`Delete ${candidate.name}`} onClick={() => setDeleting(candidate)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
      pagination={(candidates.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={candidates.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title="Filter Candidates" sections={sections} values={filters} onApply={(values) => { list.setFilters(values); list.setFilterOpen(false); }} />
      {viewed && (
        <RecordDetailDialog title={viewed.name} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          heading={{ title: viewed.name, subtitle: `${viewed.recruitment_title} — ${viewed.stage_name}`, badge: <Badge tone={STATE_TONE[CANDIDATE_STATUS[viewed.status].state]}>{CANDIDATE_STATUS[viewed.status].label}</Badge>, look: 'person' }}
          facts={factsFromColumns(byKeys(SUMMARY_KEYS), viewed)} layout="compact"
          actions={[
            viewed.can.move_next && viewed.next_stage && { label: `Move to ${viewed.next_stage.name}`, side: 'start' as const, onClick: () => { setViewing(null); setAdvancing(viewed); } },
            viewed.can.reject && viewed.reject_stage_id !== null && { label: 'Reject', variant: 'destructive' as const, onClick: () => { setViewing(null); setRejecting({ candidate: viewed, stageId: viewed.reject_stage_id! }); } },
            viewed.can.withdraw && { label: 'Withdraw', onClick: () => { setViewing(null); setWithdrawing(viewed); } },
            allowed.edit && viewed.can.edit && { label: 'Edit', onClick: () => { setViewing(null); setForm({ mode: 'edit', row: viewed }); } },
            allowed.delete && { label: 'Delete', variant: 'destructive' as const, onClick: () => setDeleting(viewed) },
          ]}>
          <Tabs key={viewed.id} defaultValue="personal" className="mt-4">
            <TabsList look="sub" aria-label="Candidate sections">
              <TabsTrigger look="sub" value="personal">Personal Info</TabsTrigger>
              <TabsTrigger look="sub" value="resume">Resume</TabsTrigger>
              <TabsTrigger look="sub" value="skills">Skill Zone</TabsTrigger>
              <TabsTrigger look="sub" value="notes">Notes</TabsTrigger>
              {can(P.interview.view) && <TabsTrigger look="sub" value="interviews">Interviews</TabsTrigger>}
            </TabsList>
            <TabsContent value="personal" className="mt-4">
              {readOnlyNote(viewed, allowed.edit) && <p className="mb-3 rounded-md bg-muted px-3 py-2 text-xs text-text-soft">{readOnlyNote(viewed, allowed.edit)}</p>}
              <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3">
                {factsFromColumns(byKeys(PERSONAL_KEYS), viewed).map((fact) => (
                  <div key={fact.label} className="min-w-0"><dt className="text-xs text-text-soft">{fact.label}</dt><dd className="mt-0.5 text-sm font-medium break-words">{fact.value ?? '-'}</dd></div>
                ))}
              </dl>
            </TabsContent>
            <TabsContent value="resume" className="mt-4 grid gap-3 text-sm">
              <a href={viewed.resume_url} target="_blank" rel="noreferrer" className="text-primary hover:underline">View resume</a>
              {viewed.cover_note && <p className="text-text-soft"><span className="font-medium text-text">Cover note: </span>{viewed.cover_note}</p>}
              {viewed.status === 'rejected' && viewed.rejection_reason_name && (
                <p className="text-text-soft">Rejection reason: <span className="text-text">{viewed.rejection_reason_name}</span></p>
              )}
            </TabsContent>
            <TabsContent value="skills" className="mt-4">
              <CandidateSkillZonePanel candidateId={viewed.id} canEdit={allowed.edit} />
            </TabsContent>
            <TabsContent value="notes" className="mt-4">
              <CandidateNotesPanel candidateId={viewed.id} canEdit={allowed.edit} />
            </TabsContent>
            {can(P.interview.view) && (
              <TabsContent value="interviews" className="mt-4">
                <InterviewsPanel candidateId={viewed.id} candidateName={viewed.name} canSchedule={can(P.interview.create)} />
              </TabsContent>
            )}
          </Tabs>
        </RecordDetailDialog>
      )}
      <CandidateFormDialog target={form} onClose={() => setForm(null)} />
      <RejectCandidateDialog target={rejecting} onClose={() => setRejecting(null)} />
      <ActionDialog open={!!withdrawing} confirmLabel="Withdraw" busy={withdrawCandidate.isPending} onConfirm={withdraw} onOpenChange={(open) => !open && setWithdrawing(null)}
        message={withdrawing ? `Mark "${withdrawing.name}" as withdrawn? They leave the pipeline and any interview still scheduled for them is cancelled.` : ''} />
      <ActionDialog open={!!advancing} confirmLabel={advancing?.next_stage?.stage_type === 'hired' ? 'Hire' : 'Move'} busy={moveCandidate.isPending} onConfirm={advance}
        onOpenChange={(open) => !open && setAdvancing(null)}
        message={advancing?.next_stage ? (advancing.next_stage.stage_type === 'hired' ? `Are you sure you want to hire "${advancing.name}"?` : `Move "${advancing.name}" from ${advancing.stage_name} to ${advancing.next_stage.name}?`) : ''} />
      <DeleteConfirmationDialog open={!!deleting} recordLabel={usage.data?.record_label ?? deleting?.name ?? ''}
        loading={usage.isPending} busy={mutations.remove.isPending} blocked={usage.data?.blocked ?? []} related={usage.data?.related ?? []}
        blockedHint={usage.data?.blocked_hint} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)} />
    </ListPage>
  );
}
