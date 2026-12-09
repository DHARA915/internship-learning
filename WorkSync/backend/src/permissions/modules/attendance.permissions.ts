import { grant, moduleHelpers, type ModuleDef } from '../permission.types.js';

const { features, feature, keysOf } = moduleHelpers('attendance');

// Rows of the role editor, in sidebar order.
feature('Dashboard', 'dashboard', 'Attendance Dashboard (scope: all = company, team = your reports, own = personal)', ['view']);
feature('Check-in / Check-out', 'clock', 'Check-in / Check-out clock (your own)', ['use']);
feature('Check-in / Check-out', 'activity', 'Check-in / Check-out Log (every check-in and check-out)', ['view']);
feature('My Attendances', 'my_attendance', 'My Attendances', ['view']);
feature('Attendances', 'attendance', 'Attendances (and the check-in / check-out log)', ['view', 'create', 'edit', 'delete', 'validate', 'approve_ot', 'export']);
feature('Attendance Requests', 'request', 'Attendance Requests', ['view', 'create', 'edit', 'delete', 'approve']);
feature('Calendar', 'calendar', 'Attendance Calendar', ['view']);

/** Typed keys used by routes and services, e.g. ATTENDANCE_KEYS.attendance.validate → 'attendance.attendance.validate'. */
const ATTENDANCE_KEYS = {
  attendanceDashboard: { view: 'attendance.dashboard.view' },
  attendanceClock: { use: 'attendance.clock.use' },
  attendanceActivity: { view: 'attendance.activity.view' },
  myAttendance: { view: 'attendance.my_attendance.view' },
  attendance: {
    view: 'attendance.attendance.view', create: 'attendance.attendance.create', edit: 'attendance.attendance.edit', delete: 'attendance.attendance.delete',
    validate: 'attendance.attendance.validate', approveOvertime: 'attendance.attendance.approve_ot', export: 'attendance.attendance.export',
  },
  attendanceRequest: {
    view: 'attendance.request.view', create: 'attendance.request.create', edit: 'attendance.request.edit',
    delete: 'attendance.request.delete', approve: 'attendance.request.approve',
  },
  attendanceCalendar: { view: 'attendance.calendar.view' },
} as const;

/**
 * Who does what (the services also check that nobody validates, approves or decides their own record, except Super Admin,
 * and that only the employee clocks in and raises a request for themselves).
 */
export const attendancePermissions: ModuleDef<typeof ATTENDANCE_KEYS> = {
  key: 'attendance',
  label: 'Attendance',
  features,
  keys: ATTENDANCE_KEYS,
  defaultGrants: {
    // Every account: own clock, own days, own correction requests, own calendar and personal dashboard.
    employee: grant('own', [
      ...keysOf('dashboard'), ...keysOf('clock'), ...keysOf('activity'), ...keysOf('my_attendance'), ...keysOf('calendar'),
      ...keysOf('request', ['view', 'create', 'edit', 'delete']),
    ]),
    // The team: sees the team's days, validates them, approves their overtime and correction requests.
    reporting_manager: grant('direct_reports', [
      ...keysOf('dashboard'), ...keysOf('calendar'), ...keysOf('activity'),
      ...keysOf('attendance', ['view', 'validate', 'approve_ot']),
      ...keysOf('request', ['view', 'approve']),
    ]),
    // HR staff: everyone's attendance; corrects days, validates, approves, exports.
    hr_executive: grant('all', [
      ...keysOf('dashboard'), ...keysOf('calendar'), ...keysOf('activity'),
      ...keysOf('attendance', ['view', 'create', 'edit', 'validate', 'approve_ot', 'export']),
      ...keysOf('request', ['view', 'approve']),
    ]),
    // Head of HR: also deletes.
    hr_manager: grant('all', [...keysOf('attendance'), ...keysOf('request', ['view', 'approve', 'delete'])]),
  },
};
