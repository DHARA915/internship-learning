import { useMemo, useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useRecruitmentMutations, useRecruitments } from '@/hooks/queries/recruitment/useRecruitments';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { STATE_LOOK } from '@/components/common/stateColors';
import { RECRUITMENT_COLUMNS, RECRUITMENT_PRIMARY_COLUMN } from '../constants/recruitment.columns';
import { RECRUITMENT_STATUS } from '../constants/recruitment.status';
import type { Recruitment } from '../types/recruitment.types';
import { RecruitmentFormDialog, type RecruitmentFormTarget } from './RecruitmentFormDialog';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { recruitmentDetail } from '../constants/recruitment.detail';
import { RecruitmentStagesPanel } from './RecruitmentStagesPanel';

interface Props {
  openJobId: number; jobOpen: boolean; jobTitle: string; jobVacancies: number; jobClosingDate: string | null;
  can: { create: boolean; edit: boolean; delete: boolean };
}

/** The hiring drives (recruitments) opened for one job. A new one can only be opened while the job itself is Open. */
export function RecruitmentsPanel({ openJobId, jobOpen, jobTitle, jobVacancies, jobClosingDate, can }: Props) {
  // A job has one recruitment, ever (open or closed), so this is at most one row: no status filter, and any row blocks opening another.
  const params = useMemo(() => ({ open_job_id: String(openJobId), page: 1, per_page: 1 }), [openJobId]);
  const recruitments = useRecruitments(params);
  const { remove } = useRecruitmentMutations();
  const [form, setForm] = useState<RecruitmentFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Recruitment | null>(null);
  const rows = recruitments.data?.data ?? [];
  const hasRecruitment = rows.length > 0;
  const viewed = rows.find((row) => row.id === viewing);

  const removeConfirmed = () => {
    if (!deleting) return;
    remove.mutate(deleting.id, {
      onSuccess: () => { toast.success(`"${deleting.title}" deleted.`); setDeleting(null); setViewing(null); },
      onError: (error) => { toast.error(error.message); setDeleting(null); },
    });
  };
  const anyAction = can.edit || can.delete;

  return (
    <ListPage<Recruitment>
      title="Recruitments" embedded
      summary={(
        <div className="mb-2">
          <h3 className="text-sm font-semibold">Recruitments ({rows.length})</h3>
          {jobOpen && hasRecruitment && <p className="text-xs text-text-soft">This job already has a recruitment. Edit it instead of opening a new one.</p>}
        </div>
      )}
      createLabel="Open Recruitment" onCreate={can.create && jobOpen && !hasRecruitment ? () => setForm({ mode: 'create', job: { id: openJobId, title: jobTitle, vacancies: jobVacancies, closingDate: jobClosingDate } }) : undefined}
      rows={rows} loading={recruitments.isPending} error={recruitments.isError ? (recruitments.error as Error) : null} onRetry={() => void recruitments.refetch()}
      primaryColumn={RECRUITMENT_PRIMARY_COLUMN} columns={RECRUITMENT_COLUMNS} rowAccent={(recruitment) => STATE_LOOK[RECRUITMENT_STATUS[recruitment.status].state].edge}
      emptyTitle={jobOpen ? 'No recruitments opened yet.' : 'No recruitments were opened for this job.'} onRowClick={(recruitment) => setViewing(recruitment.id)}
      rowActions={anyAction ? (recruitment) => (
        <>
          {can.edit && <RowActionButton label={`Edit ${recruitment.title}`} onClick={() => setForm({ mode: 'edit', recruitment })}><SquarePen /></RowActionButton>}
          {can.delete && <RowActionButton tone="danger" label={`Delete ${recruitment.title}`} onClick={() => setDeleting(recruitment)}><Trash2 /></RowActionButton>}
        </>
      ) : undefined}
    >
      <RecruitmentFormDialog target={form} onClose={() => setForm(null)} />
      {viewed && (
        <RecordDetailDialog title={viewed.title} size="xl" layout="stacked" onClose={() => setViewing(null)}
          {...recruitmentDetail(viewed, can, { onEdit: () => { setViewing(null); setForm({ mode: 'edit', recruitment: viewed }); }, onDelete: () => setDeleting(viewed) })}>
          <RecruitmentStagesPanel recruitmentId={viewed.id} />
        </RecordDetailDialog>
      )}
      <ActionDialog open={!!deleting} confirmLabel="Delete" busy={remove.isPending} onConfirm={removeConfirmed} onOpenChange={(open) => !open && setDeleting(null)}
        message={deleting ? `Are you sure you want to delete "${deleting.title}"? This cannot be undone.` : ''} />
    </ListPage>
  );
}
