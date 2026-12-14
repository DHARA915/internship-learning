import { PERMISSION_KEYS } from '../../permissions/index.js';
import { partsOf } from '../../utils/companyTime.js';
import { pendingReasons } from '../../utils/attendanceReasons.js';
import { accessService } from '../access/access.service.js';
import type { RequestRow } from '../../repositories/attendance/attendance.request.repository.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { AttendanceRequest } from '../../types/attendance/attendance.types.js';

const keys = PERMISSION_KEYS.attendanceRequest;

/** Who may decide a request: someone with the approve permission, never on their own request (Super Admin excepted) and (HR) only for people below them on the HR ladder; overtime also needs the overtime approval. */
export const mayDecide = (access: ResolvedAccess, row: Pick<RequestRow, 'employee_id' | 'kind' | 'status'>) =>
  row.status === 'requested' && accessService.can(access, keys.approve) && accessService.mayActOn(access, row.employee_id)
  && (row.kind !== 'overtime' || accessService.can(access, PERMISSION_KEYS.attendance.approveOvertime))
  // Confirming a day is the validate permission's job: an approver without it cannot approve a confirmation request.
  && (row.kind !== 'confirmation' || accessService.can(access, PERMISSION_KEYS.attendance.validate));

/** Shapes a request row for the API: parsed times, pending reasons (for a confirmation) and the viewer's `can` flags. */
export function toRequest(row: RequestRow, access: ResolvedAccess): AttendanceRequest {
  const own = access.employeeId === row.employee_id;
  // The employee may change or withdraw their own request until it is approved (a rejected one can be corrected and sent again).
  const changeable = row.status === 'requested' || row.status === 'rejected' || row.status === 'cancelled';
  const checkedIn = row.requested_in ? partsOf(row.requested_in) : null;
  const checkedOut = row.requested_out ? partsOf(row.requested_out) : null;
  const decide = mayDecide(access, row);
  return {
    id: row.id, employee: { id: row.employee_id, name: row.employee_name, badge_id: row.badge_id, photo_url: row.photo_url },
    kind: row.kind, attendance_date: row.attendance_date, shift: row.shift_name, activity_id: row.activity_id,
    check_in_date: checkedIn?.date ?? null, check_in_time: checkedIn?.time.slice(0, 5) ?? null, check_out_date: checkedOut?.date ?? null, check_out_time: checkedOut?.time.slice(0, 5) ?? null,
    overtime_minutes: row.overtime_minutes, worked_minutes: row.worked_minutes, day_overtime_minutes: row.day_overtime_minutes,
    current_in: row.day_first_in ? partsOf(row.day_first_in).time.slice(0, 5) : null, current_out: row.day_last_out ? partsOf(row.day_last_out).time.slice(0, 5) : null,
    // For a confirmation request: why the day is Pending (read before the request is decided, so a waiting request is not its own reason).
    pending_reasons: row.kind === 'confirmation' && row.day_clock_status ? pendingReasons({
      clock_status: row.day_clock_status, is_validated: row.day_validated ?? false, late_minutes: row.day_late_minutes ?? 0, early_out_minutes: row.day_early_out_minutes ?? 0,
      short_minutes: row.day_short_minutes ?? 0, source: row.day_source ?? 'clock', request_waiting: false,
    }) : [],
    description: row.description, status: row.status === 'cancelled' ? 'rejected' : row.status, decided_by: row.decided_by_name, decided_at: row.decided_at?.toISOString() ?? null,
    decision_reason: row.decision_reason, created_at: row.created_at.toISOString(),
    can: {
      edit: own && changeable && accessService.can(access, keys.edit),
      // Your own waiting request: the delete permission is enough. Someone else's (not approved): the permission must reach beyond "own"
      // (HR); a manager who only holds delete for their own requests gets no button that would only answer "no access".
      delete: row.status !== 'approved' && (own ? changeable && accessService.can(access, keys.delete) : accessService.mayActOn(access, row.employee_id) && !['own', null].includes(accessService.scopeOf(access, keys.delete))),
      approve: decide, reject: decide,
    },
  };
}
