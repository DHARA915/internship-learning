import { CalendarDays } from 'lucide-react';
import type { DataTableColumn } from '@/components/common/DataTable';
import type { FilterSection } from '@/components/common/FilterDrawer';
import { formatDate } from '@/utils/date';
import { formatDays } from '../../../shared/leave.format';
import { BREAKDOWN_LABEL, LEAVE_STATUS } from './leaveStatus';
import type { LeaveRequestFacts } from '../types/leaveRequest.types';
import type { LeaveType } from '../../leave-types/types/leaveType.types';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';

/** "Dec. 7, 2026", or "Dec. 7, 2026 (Second Half)" when only part of that day is taken. */
const dateWithPart = (date: string, breakdown: LeaveRequestFacts['start_breakdown']) => `${formatDate(date)}${breakdown === 'full' ? '' : ` (${BREAKDOWN_LABEL[breakdown]})`}`;

export const MY_REQUEST_PRIMARY_COLUMN: DataTableColumn<LeaveRequestFacts> = { key: 'leave_type', header: 'Leave Type', width: 170, text: (row) => row.leave_type.name };

export const MY_REQUEST_COLUMNS: DataTableColumn<LeaveRequestFacts>[] = [
  { key: 'start_date', header: 'Start Date', width: 190, text: (row) => dateWithPart(row.start_date, row.start_breakdown) },
  // A one-day request takes its part of the day from the start, so its end date has nothing more to say.
  { key: 'end_date', header: 'End Date', width: 190, text: (row) => (row.start_date === row.end_date ? dateWithPart(row.end_date, row.start_breakdown) : dateWithPart(row.end_date, row.end_breakdown)) },
  { key: 'days', header: 'Requested Days', width: 140, text: (row) => formatDays(row.days) },
  { key: 'status', header: 'Status', width: 120, text: (row) => LEAVE_STATUS[row.status].label, cell: (row) => <Badge tone={STATE_TONE[LEAVE_STATUS[row.status].state]}>{LEAVE_STATUS[row.status].label}</Badge> },
  { key: 'decided_by_name', header: 'Decided By', width: 160, text: (row) => row.decided_by_name },
  { key: 'created_at', header: 'Applied On', width: 130, text: (row) => formatDate(row.created_at) },
];

/** "Filter Leave Requests": the leave type and the dates the leave touches. */
export const myRequestFilterSections = (leaveTypes: LeaveType[] | undefined): FilterSection[] => [{
  title: 'Leave', icon: <CalendarDays className="size-4" />, defaultOpen: true,
  fields: [
    { key: 'leave_type_id', label: 'Leave Type', type: 'select', options: (leaveTypes ?? []).map((leaveType) => ({ value: String(leaveType.id), label: leaveType.name })) },
    { key: 'date_from', label: 'Dates', type: 'dateRange', toKey: 'date_to' },
  ],
}];
