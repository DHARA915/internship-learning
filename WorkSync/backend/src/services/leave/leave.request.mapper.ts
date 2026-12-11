import type { LeaveRequest, LeaveRequestRow } from '../../types/leave/leave.types.js';

/** A request row as the API returns it, before anyone adds what the viewer may do with it. */
export function shapeRequest(row: LeaveRequestRow): Omit<LeaveRequest, 'can'> {
  const { employee_id: employeeId, employee_name: name, badge_id: badgeId, photo_url: photoUrl, leave_type_id: leaveTypeId, leave_type_name: leaveTypeName, payment, ...rest } = row;
  return { ...rest, employee: { id: employeeId, name, badge_id: badgeId, photo_url: photoUrl }, leave_type: { id: leaveTypeId, name: leaveTypeName, payment } };
}
