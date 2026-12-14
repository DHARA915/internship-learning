import { Briefcase } from 'lucide-react';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';
import type { Option } from '@/types/common.types';
import { formatDate } from '@/utils/date';
import type { Recruitment } from '../types/recruitment.types';
import { RECRUITMENT_STATUS, RECRUITMENT_STATUS_OPTIONS } from './recruitment.status';

export const RECRUITMENT_PRIMARY_COLUMN: DataTableColumn<Recruitment> = { key: 'title', header: 'Recruitment', width: 220, text: (recruitment) => recruitment.title };

/** Columns shared by the Recruitments list embedded in an Open Job and the standalone Recruitments tab (which adds its own Job column in front). */
export const RECRUITMENT_COLUMNS: DataTableColumn<Recruitment>[] = [
  { key: 'vacancies', header: 'Vacancies', width: 100, text: (recruitment) => String(recruitment.open_job_vacancies) },
  { key: 'stage_count', header: 'Stages', width: 90, text: (recruitment) => String(recruitment.stage_count) },
  { key: 'start_date', header: 'Start Date', width: 130, text: (recruitment) => (recruitment.start_date ? formatDate(recruitment.start_date) : '-') },
  {
    key: 'status', header: 'Status', width: 120, text: (recruitment) => RECRUITMENT_STATUS[recruitment.status].label,
    cell: (recruitment) => <Badge tone={STATE_TONE[RECRUITMENT_STATUS[recruitment.status].state]}>{RECRUITMENT_STATUS[recruitment.status].label}</Badge>,
  },
];

/** The standalone Recruitments tab's own Job column, naming which Open Job the recruitment belongs to (redundant inside an Open Job's own detail window, so the embedded panel leaves it out). */
export const RECRUITMENT_JOB_COLUMN: DataTableColumn<Recruitment> = { key: 'open_job_title', header: 'Job', width: 200, text: (recruitment) => recruitment.open_job_title };

/** The Filter drawer of the standalone Recruitments list; the job list comes from the server. */
export const recruitmentFilterSections = (jobs: Option[]): FilterSection[] => [
  {
    title: 'Recruitment', icon: <Briefcase className="size-4" />, defaultOpen: true,
    fields: [
      { key: 'status', label: 'Status', type: 'select', options: RECRUITMENT_STATUS_OPTIONS },
      { key: 'open_job_id', label: 'Job', type: 'select', options: jobs },
    ],
  },
];
