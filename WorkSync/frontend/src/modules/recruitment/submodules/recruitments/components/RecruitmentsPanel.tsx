import { useMemo, useState } from 'react';
import { SquarePen, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useRecruitmentMutations, useRecruitments } from '@/hooks/queries/recruitment/useRecruitments';
import { ActionDialog } from '@/components/common/ActionDialog';
import { RowActionButton, type DataTableColumn } from '@/components/common/DataTable';
import { ListPage } from '@/components/common/ListPage';
import { QuickFilters } from '@/components/common/QuickFilters';
import { Badge } from '@/components/ui/badge';
import { STATE_LOOK, STATE_TONE } from '@/components/common/stateColors';
import { formatDate } from '@/utils/date';
import { RECRUITMENT_QUICK_FILTERS, RECRUITMENT_STATUS } from '../constants/recruitment.status';
import type { Recruitment } from '../types/recruitment.types';
import { RecruitmentFormDialog, type RecruitmentFormTarget } from './RecruitmentFormDialog';
import { RecruitmentDetailDialog } from './RecruitmentDetailDialog';

const PRIMARY_COLUMN: DataTableColumn<Recruitment> = { key: 'title', header: 'Recruitment', width: 220, text: (recruitment) => recruitment.title };
const COLUMNS: DataTableColumn<Recruitment>[] = [
  { key: 'vacancies', header: 'Vacancies', width: 100, text: (recruitment) => String(recruitment.vacancies) },
  { key: 'stage_count', header: 'Stages', width: 90, text: (recruitment) => String(recruitment.stage_count) },
  { key: 'start_date', header: 'Start Date', width: 130, text: (recruitment) => (recruitment.start_date ? formatDate(recruitment.start_date) : '-') },
  {
    key: 'status', header: 'Status', width: 120, text: (recruitment) => RECRUITMENT_STATUS[recruitment.status].label,
    cell: (recruitment) => <Badge tone={STATE_TONE[RECRUITMENT_STATUS[recruitment.status].state]}>{RECRUITMENT_STATUS[recruitment.status].label}</Badge>,
  },
];

interface Props { openJobId: number; jobOpen: boolean; jobVacancies: number; can: { create: boolean; edit: boolean; delete: boolean } }

/** The hiring drives (recruitments) opened for one job. A new one can only be opened while the job itself is Open. */
export function RecruitmentsPanel({ openJobId, jobOpen, jobVacancies, can }: Props) {
  const [status, setStatus] = useState('');
  const params = useMemo(() => ({ open_job_id: String(openJobId), status: (status || undefined) as Recruitment['status'] | undefined, page: 1, per_page: 50 }), [openJobId, status]);
  const recruitments = useRecruitments(params);
  // Independent of the status chip above, so an open recruitment hidden by the chosen filter still blocks opening another one.
  const openParams = useMemo(() => ({ open_job_id: String(openJobId), status: 'open' as const, page: 1, per_page: 1 }), [openJobId]);
  const openRecruitments = useRecruitments(openParams);
  const hasOpenRecruitment = (openRecruitments.data?.data.length ?? 0) > 0;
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
          {jobOpen && hasOpenRecruitment && <p className="text-xs text-text-soft">Close the open recruitment before starting another one for this job.</p>}
        </div>
      )}
      createLabel="Open Recruitment" onCreate={can.create && jobOpen && !hasOpenRecruitment ? () => setForm({ mode: 'create', openJobId, vacancies: jobVacancies }) : undefined}
      quickFilters={<QuickFilters label="Status" items={RECRUITMENT_QUICK_FILTERS} values={{ status }} onToggle={(_key, value) => setStatus(status === value ? '' : value)} />}
      rows={rows} loading={recruitments.isPending} error={recruitments.isError ? (recruitments.error as Error) : null} onRetry={() => void recruitments.refetch()}
      primaryColumn={PRIMARY_COLUMN} columns={COLUMNS} rowAccent={(recruitment) => STATE_LOOK[RECRUITMENT_STATUS[recruitment.status].state].edge}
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
