import type { DetailAction, DetailFact, DetailHeading } from '@/components/common/RecordDetailDialog';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';
import { formatDate } from '@/utils/date';
import type { Recruitment } from '../types/recruitment.types';
import { RECRUITMENT_STATUS } from './recruitment.status';

/** A recruitment's details window data: its heading, facts and the Edit / Delete buttons its viewer may use. The pipeline stages go in below as the window's content. */
export function recruitmentDetail(recruitment: Recruitment, can: { edit: boolean; delete: boolean }, handlers: { onEdit: () => void; onDelete: () => void }): {
  heading: DetailHeading; facts: DetailFact[]; actions: (DetailAction | false)[];
} {
  const status = RECRUITMENT_STATUS[recruitment.status];
  return {
    heading: { look: 'record', title: recruitment.title, subtitle: recruitment.open_job_title, badge: <Badge tone={STATE_TONE[status.state]}>{status.label}</Badge> },
    facts: [
      { label: 'Vacancies', value: String(recruitment.open_job_vacancies) },
      { label: 'Start Date', value: recruitment.start_date ? formatDate(recruitment.start_date) : '-' },
      { label: 'Application Deadline', value: recruitment.open_job_closing_date ? formatDate(recruitment.open_job_closing_date) : '-' },
      { label: 'Closed On', value: recruitment.closed_at ? formatDate(recruitment.closed_at) : '-' },
      { label: 'Managers', value: recruitment.manager_ids.length ? String(recruitment.manager_ids.length) : 'No managers assigned' },
      { label: 'Description', value: recruitment.description, wide: true },
    ],
    actions: [can.edit && { label: 'Edit', variant: 'outline', onClick: handlers.onEdit }, can.delete && { label: 'Delete', variant: 'destructive', onClick: handlers.onDelete }],
  };
}
