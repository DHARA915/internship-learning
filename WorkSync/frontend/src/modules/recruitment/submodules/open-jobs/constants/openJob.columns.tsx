import { Briefcase, CalendarDays } from 'lucide-react';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';
import type { Option } from '@/types/common.types';
import { formatDate } from '@/utils/date';
import type { OpenJob } from '../types/openJob.types';
import { EMPLOYMENT_TYPE_LABEL, EMPLOYMENT_TYPE_OPTIONS, OPEN_JOB_STATUS, OPEN_JOB_STATUS_OPTIONS } from './openJob.status';

/** "1 - 4 years", "1+ years", "Up to 4 years", or nothing when neither is set. */
export const formatExperience = (job: Pick<OpenJob, 'experience_min' | 'experience_max'>) => {
  if (job.experience_min !== null && job.experience_max !== null) return `${job.experience_min} - ${job.experience_max} years`;
  if (job.experience_min !== null) return `${job.experience_min}+ years`;
  if (job.experience_max !== null) return `Up to ${job.experience_max} years`;
  return '-';
};

/** "₹6,00,000 - ₹12,00,000", "₹6,00,000+", "Up to ₹12,00,000", or nothing when neither is set. */
export const formatSalary = (job: Pick<OpenJob, 'salary_min' | 'salary_max'>) => {
  const amount = (value: number) => `₹${value.toLocaleString('en-IN')}`;
  if (job.salary_min !== null && job.salary_max !== null) return `${amount(job.salary_min)} - ${amount(job.salary_max)}`;
  if (job.salary_min !== null) return `${amount(job.salary_min)}+`;
  if (job.salary_max !== null) return `Up to ${amount(job.salary_max)}`;
  return '-';
};

export const OPEN_JOB_PRIMARY_COLUMN: DataTableColumn<OpenJob> = { key: 'title', header: 'Job', sortKey: 'title', width: 220, text: (job) => job.title };

/** Columns of the Open Jobs list; the user can hide or reorder them with the column chooser. */
export const OPEN_JOB_COLUMNS: DataTableColumn<OpenJob>[] = [
  { key: 'code', header: 'Code', width: 100, text: (job) => job.code },
  { key: 'department', header: 'Department', width: 160, text: (job) => job.department_name ?? '-' },
  { key: 'job_position', header: 'Job Position', width: 160, text: (job) => job.job_position_name ?? '-' },
  { key: 'vacancies', header: 'Vacancies', width: 100, text: (job) => String(job.vacancies) },
  { key: 'employment_type', header: 'Type', width: 120, text: (job) => EMPLOYMENT_TYPE_LABEL[job.employment_type] },
  { key: 'experience', header: 'Experience', width: 130, text: (job) => formatExperience(job) },
  { key: 'salary', header: 'Salary', width: 160, text: (job) => formatSalary(job) },
  { key: 'closing_date', header: 'Closing Date', width: 130, text: (job) => (job.closing_date ? formatDate(job.closing_date) : '-') },
  {
    key: 'status', header: 'Status', width: 170, text: (job) => OPEN_JOB_STATUS[job.status].label,
    cell: (job) => (
      <span className="inline-flex items-center gap-2">
        <Badge tone={STATE_TONE[OPEN_JOB_STATUS[job.status].state]}>{OPEN_JOB_STATUS[job.status].label}</Badge>
        {job.is_published && <Badge tone="success" size="xs" outlined>Published</Badge>}
      </span>
    ),
  },
];

/** The Filter drawer of the Open Jobs list; the department and job position lists come from the server. */
export const openJobFilterSections = (departments: Option[], jobPositions: Option[]): FilterSection[] => [
  {
    title: 'Job', icon: <Briefcase className="size-4" />, defaultOpen: true,
    fields: [
      { key: 'status', label: 'Status', type: 'select', options: OPEN_JOB_STATUS_OPTIONS },
      { key: 'department_id', label: 'Department', type: 'select', options: departments },
      { key: 'job_position_id', label: 'Job Position', type: 'select', options: jobPositions },
      { key: 'employment_type', label: 'Employment Type', type: 'select', options: EMPLOYMENT_TYPE_OPTIONS },
      { key: 'is_published', label: 'Published', type: 'segmented', options: [{ value: '', label: 'Any' }, { value: 'true', label: 'Yes' }, { value: 'false', label: 'No' }] },
    ],
  },
  {
    title: 'Closing Date', icon: <CalendarDays className="size-4" />,
    fields: [{ key: 'closing_from', label: 'Closing Date', type: 'dateRange', toKey: 'closing_to' }],
  },
];
