import { useMemo, useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useRecruitmentMutations, useRecruitments } from '@/hooks/queries/recruitment/useRecruitments';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { QuickFilters } from '@/components/common/QuickFilters';
import { STATE_LOOK } from '@/components/common/stateColors';
import { RECRUITMENT_COLUMNS, RECRUITMENT_PRIMARY_COLUMN } from '../constants/recruitment.columns';
import { RECRUITMENT_QUICK_FILTERS, RECRUITMENT_STATUS } from '../constants/recruitment.status';
import type { Recruitment } from '../types/recruitment.types';
import { RecruitmentFormDialog, type RecruitmentFormTarget } from './RecruitmentFormDialog';
import { RecruitmentDetailDialog } from './RecruitmentDetailDialog';

interface Props {
  openJobId: number; jobOpen: boolean; jobTitle: string; jobVacancies: number; jobClosingDate: string | null;
  can: { create: boolean; edit: boolean; delete: boolean };
}

/** The hiring drives (recruitments) opened for one job. A new one can only be opened while the job itself is Open. */
export function RecruitmentsPanel({ openJobId, jobOpen, jobTitle, jobVacancies, jobClosingDate, can }: Props) {
  const [status, setStatus] = useState('');
  const params = useMemo(() => ({ open_job_id: String(openJobId), status: (status || undefined) as Recruitment['status'] | undefined, page: 1, per_page: 50 }), [openJobId, status]);
  const recruitments = useRecruitments(params);
  // Independent of the status chip above: a job may have only one recruitment, ever, so any existing one (open or closed) blocks opening another.
  const anyParams = useMemo(() => ({ open_job_id: String(openJobId), page: 1, per_page: 1 }), [openJobId]);
  const anyRecruitment = useRecruitments(anyParams);
  const hasRecruitment = (anyRecruitment.data?.data.length ?? 0) > 0;
  const { remove } = useRecruitmentMutations();
  const [form, setForm] = useState<RecruitmentFormTarget>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Recruitment | null>(null);
  const rows = recruitments.data?.data ?? [];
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
      createLabel="Open Recruitment" onCreate={can.create && jobOpen && !hasRecruitment ? () => setForm({ mode: 'create', openJobId, jobTitle, jobVacancies, jobClosingDate }) : undefined}
      quickFilters={<QuickFilters label="Status" items={RECRUITMENT_QUICK_FILTERS} values={{ status }} onToggle={(_key, value) => setStatus(status === value ? '' : value)} />}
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
        <RecruitmentDetailDialog recruitment={viewed} can={can} onClose={() => setViewing(null)}
          onEdit={() => { setViewing(null); setForm({ mode: 'edit', recruitment: viewed }); }} onDelete={() => setDeleting(viewed)} />
      )}
      <ActionDialog open={!!deleting} confirmLabel="Delete" busy={remove.isPending} onConfirm={removeConfirmed} onOpenChange={(open) => !open && setDeleting(null)}
        message={deleting ? `Are you sure you want to delete "${deleting.title}"? This cannot be undone.` : ''} />
    </ListPage>
  );
}
