import { Flag } from 'lucide-react';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';
import type { Option } from '@/types/common.types';
import { formatDate } from '@/utils/date';
import type { Milestone } from '../types/milestone.types';
import { MILESTONE_STATUS, MILESTONE_STATUS_OPTIONS } from './milestone.status';

export const MILESTONE_PRIMARY_COLUMN: DataTableColumn<Milestone> = { key: 'title', header: 'Milestone', width: 220, text: (milestone) => milestone.title };

/** Columns shared by the standalone Milestones list; its own Project column is added in front. */
export const MILESTONE_COLUMNS: DataTableColumn<Milestone>[] = [
  { key: 'due_date', header: 'Due Date', width: 130, text: (milestone) => (milestone.due_date ? formatDate(milestone.due_date) : '-') },
  {
    key: 'status', header: 'Status', width: 120, text: (milestone) => MILESTONE_STATUS[milestone.status].label,
    cell: (milestone) => <Badge tone={STATE_TONE[MILESTONE_STATUS[milestone.status].state]}>{MILESTONE_STATUS[milestone.status].label}</Badge>,
  },
];

export const MILESTONE_PROJECT_COLUMN: DataTableColumn<Milestone> = { key: 'project_title', header: 'Project', width: 200, text: (milestone) => milestone.project_title };

/** The Filter drawer of the standalone Milestones list; the project list comes from the server. */
export const milestoneFilterSections = (projects: Option[]): FilterSection[] => [
  {
    title: 'Milestone', icon: <Flag className="size-4" />, defaultOpen: true,
    fields: [
      { key: 'status', label: 'Status', type: 'select', options: MILESTONE_STATUS_OPTIONS },
      { key: 'project_id', label: 'Project', type: 'select', options: projects },
    ],
  },
];
