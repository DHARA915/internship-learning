import { CalendarClock } from 'lucide-react';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';
import { formatDateTime } from '@/utils/date';
import type { Interview } from '../types/interview.types';
import { INTERVIEW_MODE_OPTIONS, INTERVIEW_STATUS, INTERVIEW_STATUS_OPTIONS } from './interview.status';

const MODE_LABEL = Object.fromEntries(INTERVIEW_MODE_OPTIONS.map((option) => [option.value, option.label]));

/** The average of the ratings the viewer can see (HR: the whole panel's, a panel member: their own). */
export function averageRating(interview: Interview): string {
  const rated = interview.feedbacks.filter((entry) => entry.rating !== null);
  if (!rated.length) return '-';
  const average = rated.reduce((total, entry) => total + (entry.rating ?? 0), 0) / rated.length;
  return `${(Math.round(average * 10) / 10).toString()} / 5`;
}

export const INTERVIEW_PRIMARY_COLUMN: DataTableColumn<Interview> = { key: 'candidate', header: 'Candidate', width: 200, text: (interview) => interview.candidate_name };

/** Columns of the Interviews list; the user can hide or reorder them with the column chooser. */
export const INTERVIEW_COLUMNS: DataTableColumn<Interview>[] = [
  { key: 'recruitment', header: 'Recruitment', width: 180, text: (interview) => interview.recruitment_title },
  { key: 'scheduled_at', header: 'Scheduled At', width: 170, text: (interview) => formatDateTime(interview.scheduled_at) },
  { key: 'ends_at', header: 'Ends At', width: 170, text: (interview) => formatDateTime(interview.ends_at) },
  { key: 'mode', header: 'Mode', width: 110, text: (interview) => MODE_LABEL[interview.mode] ?? interview.mode },
  { key: 'panel', header: 'Panel', width: 200, text: (interview) => interview.panelist_names ?? '-' },
  {
    key: 'status', header: 'Status', width: 130, text: (interview) => INTERVIEW_STATUS[interview.status].label,
    cell: (interview) => <Badge tone={STATE_TONE[INTERVIEW_STATUS[interview.status].state]}>{INTERVIEW_STATUS[interview.status].label}</Badge>,
  },
  { key: 'rating', header: 'Rating', width: 90, text: (interview) => averageRating(interview) },
  { key: 'feedback', header: 'Feedback Given', width: 130, text: (interview) => `${interview.feedback_count} of ${interview.panelists.length}` },
];

/** The Filter drawer of the Interviews list. */
export const interviewFilterSections = (): FilterSection[] => [
  {
    title: 'Interview', icon: <CalendarClock className="size-4" />, defaultOpen: true,
    fields: [{ key: 'status', label: 'Status', type: 'select', options: INTERVIEW_STATUS_OPTIONS }],
  },
];
