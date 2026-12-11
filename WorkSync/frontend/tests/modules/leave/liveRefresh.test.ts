import { describe, expect, it } from 'vitest';

const SOURCES = import.meta.glob<string>('../../../src/modules/leave/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true });
const sourceOf = (suffix: string) => Object.entries(SOURCES).find(([path]) => path.endsWith(suffix))?.[1] ?? '';

describe('every leave screen reloads when leave changes (apply, decide, cancel, assign, rules)', () => {
  it('defines what the leave screens follow once', () => {
    expect(sourceOf('shared/leave.format.ts')).toContain('LEAVE_LIVE = { topic: LIVE_TOPICS.attendance, queryKey: queryKeys.leave.all }');
  });

  it.each([
    ['My Leave Requests', 'my-leave-requests/pages/MyLeaveRequestsPage.tsx'],
    ['Leave Requests', 'leave-requests/pages/LeaveRequestsPage.tsx'],
    ['Assigned Leave', 'assigned-leave/pages/AssignedLeavePage.tsx'],
    ['Leave Balance', 'leave-balance/pages/LeaveBalancePage.tsx'],
    ['Leave Types', 'leave-types/pages/LeaveTypesPage.tsx'],
    ['Holidays', 'holidays/pages/HolidaysPage.tsx'],
    ['Company Leaves', 'company-leaves/pages/CompanyLeavesPage.tsx'],
    ['Restricted Leave', 'restricted-leave/pages/RestrictedLeavePage.tsx'],
  ])('%s is a ListPage that follows the leave live topic', (_name, file) => {
    expect(sourceOf(file)).toContain('live={LEAVE_LIVE}');
  });

  it.each([
    ['Leave Dashboard', 'dashboard/pages/LeaveDashboardPage.tsx'],
    ['Leave Calendar', 'calendar/pages/LeaveCalendarPage.tsx'],
  ])('%s listens to the leave live topic itself', (_name, file) => {
    expect(sourceOf(file)).toContain('useLiveRefresh(LIVE_TOPICS.attendance, queryKeys.leave.all)');
  });
});
