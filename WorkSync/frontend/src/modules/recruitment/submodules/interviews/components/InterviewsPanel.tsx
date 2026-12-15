import { useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { useInterviewMutations, useInterviews } from '@/hooks/queries/recruitment/useInterviews';
import { INTERVIEW_COLUMNS, INTERVIEW_PRIMARY_COLUMN } from '../constants/interview.columns';
import { InterviewFormDialog, type InterviewFormTarget } from './InterviewFormDialog';
import type { Interview } from '../types/interview.types';

interface Props { candidateId: number; candidateName: string; canSchedule: boolean }

/** HR's view of a candidate's interviews: schedule, reschedule and delete. A panelist gives feedback from the Interviews page instead. */
export function InterviewsPanel({ candidateId, candidateName, canSchedule }: Props) {
  const interviews = useInterviews({ candidate_id: candidateId, page: 1, per_page: 50 });
  const { remove } = useInterviewMutations();
  const [form, setForm] = useState<InterviewFormTarget>(null);
  const [deleting, setDeleting] = useState<Interview | null>(null);
  const rows = interviews.data?.data ?? [];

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
      createLabel="Schedule Interview" onCreate={canSchedule ? () => setForm({ mode: 'create', candidateId, candidateName }) : undefined}
      rows={rows} loading={interviews.isPending} error={interviews.isError ? (interviews.error as Error) : null} onRetry={() => void interviews.refetch()}
      primaryColumn={INTERVIEW_PRIMARY_COLUMN} columns={INTERVIEW_COLUMNS.filter((column) => column.key !== 'recruitment')}
      emptyTitle="No interviews scheduled yet."
      rowActions={canSchedule ? (interview) => (
        <>
          <RowActionButton label="Reschedule interview" onClick={() => setForm({ mode: 'edit', interview })}><SquarePen /></RowActionButton>
          <RowActionButton tone="danger" label="Delete interview" onClick={() => setDeleting(interview)}><Trash2 /></RowActionButton>
        </>
      ) : undefined}
    >
      <InterviewFormDialog target={form} onClose={() => setForm(null)} />
      <ActionDialog open={!!deleting} confirmLabel="Delete" busy={remove.isPending} onConfirm={removeInterview} onOpenChange={(open) => !open && setDeleting(null)}
        message="Are you sure you want to delete this interview? This cannot be undone." />
    </ListPage>
  );
}
