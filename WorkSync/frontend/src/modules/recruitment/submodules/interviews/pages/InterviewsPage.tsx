import { useState } from 'react';
import { MessageSquareText, SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { useListFilters } from '@/hooks/common/useListFilters';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { useInterviewMutations, useInterviews } from '@/hooks/queries/recruitment/useInterviews';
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
import { INTERVIEW_COLUMNS, INTERVIEW_PRIMARY_COLUMN, interviewFilterSections } from '../constants/interview.columns';
import { INTERVIEW_QUICK_FILTERS, INTERVIEW_STATUS } from '../constants/interview.status';
import { InterviewFeedbackDialog } from '../components/InterviewFeedbackDialog';
import { InterviewFormDialog, type InterviewFormTarget } from '../components/InterviewFormDialog';
import type { Interview, InterviewStatus } from '../types/interview.types';

const INTERVIEWS_LIVE = { topic: LIVE_TOPICS.recruitment, queryKey: queryKeys.recruitment.all } as const;

/**
 * Recruitment → Interviews: HR schedules interviews and sees every one; a panelist (any employee asked to take an interview) sees only
 * their own ("own" scope) and may only record its outcome, never reschedule or change the panel.
 */
export default function InterviewsPage() {
  useDocumentTitle('Interviews');
  const { can } = usePermission();
  const list = useListFilters();
  const { filters } = list;
  const [form, setForm] = useState<InterviewFormTarget>(null);
  const [feedback, setFeedback] = useState<Interview | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Interview | null>(null);
  const mutations = useInterviewMutations();

  const canSchedule = can(P.interview.create);
  const canDelete = can(P.interview.delete);
  const interviews = useInterviews({ status: (filters.status as InterviewStatus) || undefined, page: list.page, per_page: list.perPage });
  const sections = interviewFilterSections();
  const chips = describeFilters(sections, filters);
  const rows = interviews.data?.data ?? [];

  const remove = () => {
    if (!deleting) return;
    mutations.remove.mutate(deleting.id, {
      onSuccess: () => { toast.success('Interview deleted.'); setDeleting(null); setViewing(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  const viewed = rows.find((row) => row.id === viewing);
  return (
    <ListPage<Interview>
      live={INTERVIEWS_LIVE} columnsKey="recruitment.interviews" title="Interviews" onOpenFilter={() => list.setFilterOpen(true)} filters={chips}
      onRemoveFilter={(key) => list.removeFilter(key)} onClearFilters={() => list.setFilters({})}
      rows={rows} loading={interviews.isPending} error={interviews.isError ? (interviews.error as Error) : null} onRetry={() => void interviews.refetch()}
      primaryColumn={INTERVIEW_PRIMARY_COLUMN} columns={INTERVIEW_COLUMNS} rowAccent={(interview) => STATE_LOOK[INTERVIEW_STATUS[interview.status].state].edge}
      emptyTitle="No interviews found" onRowClick={(interview) => setViewing(interview.id)}
      quickFilters={<QuickFilters label="Status" items={INTERVIEW_QUICK_FILTERS} values={filters} onToggle={list.toggleFilter} />}
      actionsWidth={20 + (Number(canSchedule) + Number(canDelete) + Number(!canSchedule)) * 32}
      rowActions={(interview) => (
        <>
          {canSchedule && <RowActionButton label={`Reschedule interview for ${interview.candidate_name}`} onClick={() => setForm({ mode: 'edit', interview })}><SquarePen /></RowActionButton>}
          {!canSchedule && interview.status !== 'cancelled' && (
            <RowActionButton label={`Give feedback for ${interview.candidate_name}`} onClick={() => setFeedback(interview)}><MessageSquareText /></RowActionButton>
          )}
          {canDelete && <RowActionButton tone="danger" label={`Delete interview for ${interview.candidate_name}`} onClick={() => setDeleting(interview)}><Trash2 /></RowActionButton>}
        </>
      )}
      pagination={(interviews.data?.total ?? 0) > 0 && <Pagination page={list.page} perPage={list.perPage} total={interviews.data?.total ?? 0} onPage={list.setPage} onPerPage={list.setPerPage} />}
    >
      <FilterDrawer open={list.filterOpen} onOpenChange={list.setFilterOpen} title="Filter Interviews" sections={sections} values={filters} onApply={(values) => { list.setFilters(values); list.setFilterOpen(false); }} />
      {viewed && (
        <RecordDetailDialog title={viewed.candidate_name} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          facts={factsFromColumns([INTERVIEW_PRIMARY_COLUMN, ...INTERVIEW_COLUMNS], viewed)}
          actions={[
            canSchedule && { label: 'Reschedule', onClick: () => { setViewing(null); setForm({ mode: 'edit', interview: viewed }); } },
            !canSchedule && viewed.status !== 'cancelled' && { label: 'Give Feedback', onClick: () => { setViewing(null); setFeedback(viewed); } },
            canDelete && { label: 'Delete', variant: 'destructive' as const, onClick: () => setDeleting(viewed) },
          ]}
        />
      )}
      <InterviewFormDialog target={form} onClose={() => setForm(null)} />
      <InterviewFeedbackDialog interview={feedback} onClose={() => setFeedback(null)} />
      <ActionDialog open={!!deleting} confirmLabel="Delete" busy={mutations.remove.isPending} onConfirm={remove} onOpenChange={(open) => !open && setDeleting(null)}
        message="Are you sure you want to delete this interview? This cannot be undone." />
    </ListPage>
  );
}
