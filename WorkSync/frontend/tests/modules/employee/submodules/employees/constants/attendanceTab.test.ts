import { describe, expect, it } from 'vitest';
import { ATTENDANCE_SUBS, ATTENDANCE_TAB_PERMISSIONS } from '@/modules/employee/submodules/employees/constants/attendanceTab';

describe('Attendance profile tab', () => {
  it('has the Attendance module’s four pages, each behind its own view permission', () => {
    expect(ATTENDANCE_SUBS.map((sub) => sub.label)).toEqual(['Attendances', 'Attendance Requests', 'Calendar', 'Check-in / Check-out']);
    expect(Object.fromEntries(ATTENDANCE_SUBS.map((sub) => [sub.id, sub.permissions]))).toEqual({
      attendances: ['attendance.my_attendance.view', 'attendance.attendance.view'], requests: ['attendance.request.view'], calendar: ['attendance.calendar.view'], log: ['attendance.activity.view'],
    });
  });

  it('opens the tab when any one of them may be viewed', () => {
    expect(ATTENDANCE_TAB_PERMISSIONS).toHaveLength(5);
  });
});
