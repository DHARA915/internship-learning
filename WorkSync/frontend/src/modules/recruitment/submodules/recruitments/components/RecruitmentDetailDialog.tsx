import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';
import { RecordDetailDialog } from '@/components/common/RecordDetailDialog';
import { formatDate } from '@/utils/date';
import { RECRUITMENT_STATUS } from '../constants/recruitment.status';
import type { Recruitment } from '../types/recruitment.types';
import { RecruitmentStagesPanel } from './RecruitmentStagesPanel';

interface Props {
  recruitment: Recruitment;
  can: { create: boolean; edit: boolean; delete: boolean };
  onEdit: () => void;
  onDelete: () => void;
  onClose: () => void;
}

/** A recruitment's facts, and its pipeline stages below (read-only: stages are managed in Edit). */
export function RecruitmentDetailDialog({ recruitment, can, onEdit, onDelete, onClose }: Props) {
  const status = RECRUITMENT_STATUS[recruitment.status];
  return (
    <RecordDetailDialog title={recruitment.title} size="xl" onClose={onClose}
      heading={{ look: 'record', title: recruitment.title, subtitle: recruitment.open_job_title, badge: <Badge tone={STATE_TONE[status.state]}>{status.label}</Badge> }}
      layout="stacked"
      facts={[
        { label: 'Vacancies', value: String(recruitment.open_job_vacancies) },
        { label: 'Start Date', value: recruitment.start_date ? formatDate(recruitment.start_date) : '-' },
        { label: 'Application Deadline', value: recruitment.open_job_closing_date ? formatDate(recruitment.open_job_closing_date) : '-' },
        { label: 'Closed On', value: recruitment.closed_at ? formatDate(recruitment.closed_at) : '-' },
        { label: 'Managers', value: recruitment.manager_ids.length ? String(recruitment.manager_ids.length) : 'No managers assigned' },
        { label: 'Description', value: recruitment.description, wide: true },
      ]}
      actions={[can.edit && { label: 'Edit', variant: 'outline', onClick: onEdit }, can.delete && { label: 'Delete', variant: 'destructive', onClick: onDelete }]}>
      <RecruitmentStagesPanel recruitmentId={recruitment.id} />
    </RecordDetailDialog>
  );
}
