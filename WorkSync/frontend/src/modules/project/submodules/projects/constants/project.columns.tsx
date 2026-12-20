import { Building2 } from 'lucide-react';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';
import { formatDate } from '@/utils/date';
import type { Project } from '../types/project.types';
import { PROJECT_STATUS, PROJECT_STATUS_OPTIONS } from './project.status';

export const PROJECT_PRIMARY_COLUMN: DataTableColumn<Project> = { key: 'title', header: 'Project', width: 220, text: (project) => project.title };

export const PROJECT_COLUMNS: DataTableColumn<Project>[] = [
  { key: 'member_count', header: 'Members', width: 100, text: (project) => String(project.member_count) },
  { key: 'start_date', header: 'Start Date', width: 130, text: (project) => (project.start_date ? formatDate(project.start_date) : '-') },
  { key: 'end_date', header: 'End Date', width: 130, text: (project) => (project.end_date ? formatDate(project.end_date) : '-') },
  {
    key: 'status', header: 'Status', width: 120, text: (project) => PROJECT_STATUS[project.status].label,
    cell: (project) => <Badge tone={STATE_TONE[PROJECT_STATUS[project.status].state]}>{PROJECT_STATUS[project.status].label}</Badge>,
  },
];

export const projectFilterSections: FilterSection[] = [
  { title: 'Project', icon: <Building2 className="size-4" />, defaultOpen: true, fields: [{ key: 'status', label: 'Status', type: 'select', options: PROJECT_STATUS_OPTIONS }] },
];
