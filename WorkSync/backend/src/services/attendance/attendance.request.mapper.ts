import { PERMISSION_KEYS } from '../../permissions/index.js';
import { partsOf } from '../../utils/companyTime.js';
import { accessService } from '../access/access.service.js';
import type { RequestRow } from '../../repositories/attendance/attendance.request.repository.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { AttendanceRequest } from '../../types/attendance/attendance.types.js';

const keys = PERMISSION_KEYS.attendanceRequest;

/** Who may decide a request: someone with the approve permission, never on their own request (Super Admin excepted); overtime also needs the overtime approval. */
export const mayDecide = (access: ResolvedAccess, row: Pick<RequestRow, 'employee_id' | 'kind' | 'status'>) =>
  row.status === 'requested' && accessService.can(access, keys.approve) && (access.all || access.employeeId !== row.employee_id)
  && (row.kind === 'attendance' || accessService.can(access, PERMISSION_KEYS.attendance.approveOvertime));

export function toRequest(row: RequestRow, access: ResolvedAccess): AttendanceRequest {
  const own = access.employeeId === row.employee_id;
  const open = row.status === 'requested';
  const checkedIn = row.requested_in ? partsOf(row.requested_in) : null;
  const checkedOut = row.requested_out ? partsOf(row.requested_out) : null;
  const decide = mayDecide(access, row);
  return {
    id: row.id, employee: { id: row.employee_id, name: row.employee_name, badge_id: row.badge_id, photo_url: row.photo_url },
    kind: row.kind, attendance_date: row.attendance_date, shift: row.shift_name, activity_id: row.activity_id,
    check_in_date: checkedIn?.date ?? null, check_in_time: checkedIn?.time.slice(0, 5) ?? null, check_out_date: checkedOut?.date ?? null, check_out_time: checkedOut?.time.slice(0, 5) ?? null,
    overtime_minutes: row.overtime_minutes, worked_minutes: row.worked_minutes, day_overtime_minutes: row.day_overtime_minutes,
    description: row.description, status: row.status === 'cancelled' ? 'rejected' : row.status, decided_by: row.decided_by_name, decided_at: row.decided_at?.toISOString() ?? null,
    decision_reason: row.decision_reason, created_at: row.created_at.toISOString(),
    can: {
      edit: own && open && accessService.can(access, keys.edit),
      // Your own waiting request: the delete permission is enough. Someone else's (not approved): the permission must reach beyond "own"
      // (HR); a manager who only holds delete for their own requests gets no button that would only answer "no access".
      delete: row.status !== 'approved' && (own ? open && accessService.can(access, keys.delete) : !['own', null].includes(accessService.scopeOf(access, keys.delete))),
      approve: decide, reject: decide,
    },
  };
}
