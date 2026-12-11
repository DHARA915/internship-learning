import { describe, expect, it } from 'vitest';
import { LEAVE_SUBS, LEAVE_TAB_PERMISSIONS } from '@/modules/employee/submodules/employees/constants/leaveTab';

describe('Leave profile tab', () => {
  it('has the Leave module’s three pages, each behind its own view permission', () => {
    expect(LEAVE_SUBS.map((sub) => sub.label)).toEqual(['Leave Requests', 'Leave Balance', 'Calendar']);
    expect(Object.fromEntries(LEAVE_SUBS.map((sub) => [sub.id, sub.permissions]))).toEqual({
      requests: ['leave.my_leave_request.view', 'leave.leave_request.view'], balance: ['leave.leave_balance.view'], calendar: ['leave.calendar.view'],
    });
  });

  it('opens the tab when any one of them may be viewed', () => {
    expect(LEAVE_TAB_PERMISSIONS).toHaveLength(4);
  });
});
