import type { DetailAction, DetailFact } from '@/components/common/RecordDetailDialog';
import { Badge } from '@/components/ui/badge';
import { STATE_TONE } from '@/components/common/stateColors';
import { CREDIT_LABEL, formatHoursMinutes } from '../../../shared/attendance.format';
import type { AttendanceRequest } from '../../requests/types/request.types';
import type { AttendanceDetail } from '../services/attendance.service';
import { OVERTIME_LABEL } from './attendance.columns';

/** What the viewer can start from a day's details window; each opens its own form or dialog, the window closes first. */
export interface AttendanceDayHandlers {
  /** The employee asks about this day (confirm it or change its times). */
  onAsk: (day: AttendanceDetail) => void;
  /** The employee applies for this day's overtime / changes their pending overtime request. */
  onApplyOvertime: (day: AttendanceDetail) => void;
  onEditOvertime: (request: AttendanceRequest) => void;
  /** Opens a waiting request (confirmation / time change, or overtime) to approve or reject it. */
  onReview: (requestId: number) => void;
}

/** The window's title: who and which day. */
export const attendanceDayTitle = (day: AttendanceDetail | undefined) => (day ? `${day.employee.name} · ${day.attendance_date}` : 'Attendance');

/** The day's totals as the details window's facts. */
export function attendanceDayFacts(day: AttendanceDetail): DetailFact[] {
  return [
    { label: 'Shift', value: day.shift?.name ?? '-' },
    { label: 'At Work', value: formatHoursMinutes(day.worked_minutes) },
    { label: 'Break', value: formatHoursMinutes(day.break_minutes) },
    { label: 'Late', value: formatHoursMinutes(day.late_minutes) },
    { label: 'Early Out', value: formatHoursMinutes(day.early_out_minutes) },
    { label: 'Short', value: formatHoursMinutes(day.short_minutes) },
    { label: 'Day Credit', value: day.day_credit ? CREDIT_LABEL[day.day_credit] : '-' },
    { label: 'Overtime Worked', value: formatHoursMinutes(day.overtime_minutes) },
    {
      label: 'Overtime Approved', valueClassName: 'mt-0.5 text-sm font-medium',
      value: day.ot_status === 'approved' ? <Badge tone={STATE_TONE.overtime}>{formatHoursMinutes(day.approved_overtime_minutes)}</Badge>
        : <Badge tone={STATE_TONE[day.ot_status === 'pending' ? 'pending' : day.ot_status === 'rejected' ? 'rejected' : 'none']}>{OVERTIME_LABEL[day.ot_status]}</Badge>,
    },
  ];
}

/**
 * The footer buttons: every one says what it does, and which show depends on who is looking at which day (the server decides, `can`).
 * The employee's own overtime request that still waits (or was rejected) can be changed from here.
 */
export function attendanceDayActions(day: AttendanceDetail, handlers: AttendanceDayHandlers): (DetailAction | false)[] {
  const pendingOvertime = day.requests.find((request) => request.kind === 'overtime' && request.can.edit);
  return [
    day.can.request && { label: 'Ask About This Day', variant: 'outline', onClick: () => handlers.onAsk(day) },
    day.can.request_overtime && !pendingOvertime && { label: 'Apply Overtime Request', variant: 'outline', onClick: () => handlers.onApplyOvertime(day) },
    !!pendingOvertime && { label: 'Edit Overtime Request', variant: 'outline', onClick: () => handlers.onEditOvertime(pendingOvertime) },
    !!day.can.review && !!day.open_request && { label: 'Review Request', variant: 'outline', onClick: () => handlers.onReview(day.open_request!.id) },
    !!day.can.review_overtime && !!day.open_overtime && { label: 'Review Overtime Request', variant: 'outline', onClick: () => handlers.onReview(day.open_overtime!.id) },
  ];
}
