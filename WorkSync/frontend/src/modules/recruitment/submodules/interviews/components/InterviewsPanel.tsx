import { useState } from 'react';
import { CircleX, MessageSquareText, SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { useInterviewMutations, useInterviews } from '@/hooks/queries/recruitment/useInterviews';
import { INTERVIEW_COLUMNS, INTERVIEW_PRIMARY_COLUMN } from '../constants/interview.columns';
import { CancelInterviewDialog } from './CancelInterviewDialog';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { detailNav } from '@/components/common/recordDetail';
import { interviewDetail } from '../constants/interview.detail';
import { InterviewFeedbackList } from './InterviewFeedbackList';
import { InterviewFeedbackDialog } from './InterviewFeedbackDialog';
import { InterviewFormDialog, type InterviewFormTarget } from './InterviewFormDialog';
import type { Interview } from '../types/interview.types';

interface Props { candidateId: number; candidateName: string; canSchedule: boolean }

/** A candidate's interviews: HR schedules, reschedules, cancels and deletes; a panel member gives feedback (the server's `can` flags decide which icons show). */
export function InterviewsPanel({ candidateId, candidateName, canSchedule }: Props) {
  const interviews = useInterviews({ candidate_id: candidateId, page: 1, per_page: 50 });
  const { remove } = useInterviewMutations();
  const [form, setForm] = useState<InterviewFormTarget>(null);
  const [feedback, setFeedback] = useState<Interview | null>(null);
  const [deleting, setDeleting] = useState<Interview | null>(null);
  const [cancelling, setCancelling] = useState<Interview | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const rows = interviews.data?.data ?? [];
  const viewed = rows.find((row) => row.id === viewing);

  const removeInterview = () => {
    if (!deleting) return;
    remove.mutate(deleting.id, {
      onSuccess: () => { toast.success('Interview deleted.'); setDeleting(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };

  return (
    <ListPage<Interview>
      title="Interviews" embedded summary={<h3 className="mb-2 text-sm font-semibold">Interviews ({rows.length})</h3>}
      createLabel="Schedule Interview" onCreate={canSchedule ? () => setForm({ mode: 'create', candidate: { id: candidateId, name: candidateName } }) : undefined}
      rows={rows} loading={interviews.isPending} error={interviews.isError ? (interviews.error as Error) : null} onRetry={() => void interviews.refetch()}
      primaryColumn={INTERVIEW_PRIMARY_COLUMN} columns={INTERVIEW_COLUMNS.filter((column) => column.key !== 'recruitment')}
      emptyTitle="No interviews scheduled yet." onRowClick={(interview) => setViewing(interview.id)}
      rowActions={(interview) => (
        <>
          {interview.can.edit && <RowActionButton label="Reschedule interview" onClick={() => setForm({ mode: 'edit', interview })}><SquarePen /></RowActionButton>}
          {interview.can.feedback && <RowActionButton label="Give feedback" onClick={() => setFeedback(interview)}><MessageSquareText /></RowActionButton>}
          {interview.can.cancel && <RowActionButton tone="danger" label="Cancel interview" onClick={() => setCancelling(interview)}><CircleX /></RowActionButton>}
          {interview.can.delete && <RowActionButton tone="danger" label="Delete interview" onClick={() => setDeleting(interview)}><Trash2 /></RowActionButton>}
        </>
      )}
    >
      {viewed && (
        <RecordDetailDialog title={viewed.candidate_name} size="lg" onClose={() => setViewing(null)} nav={detailNav(rows, viewed, setViewing)}
          {...interviewDetail(viewed, { onClose: () => setViewing(null), onReschedule: (interview) => setForm({ mode: 'edit', interview }), onFeedback: setFeedback, onCancel: setCancelling, onDelete: setDeleting }, ['recruitment'])}>
          <InterviewFeedbackList interview={viewed} />
        </RecordDetailDialog>
      )}
      <InterviewFormDialog target={form} onClose={() => setForm(null)} />
      <InterviewFeedbackDialog interview={feedback} onClose={() => setFeedback(null)} />
      <CancelInterviewDialog interview={cancelling} onClose={() => setCancelling(null)} />
      <ActionDialog open={!!deleting} confirmLabel="Delete" busy={remove.isPending} onConfirm={removeInterview} onOpenChange={(open) => !open && setDeleting(null)}
        message="Are you sure you want to delete this interview? This cannot be undone." />
    </ListPage>
  );
}
