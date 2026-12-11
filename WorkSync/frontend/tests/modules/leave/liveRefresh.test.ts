import { describe, expect, it } from 'vitest';

const SOURCES = import.meta.glob<string>('../../../src/modules/leave/**/*.tsx', { query: '?raw', import: 'default', eager: true });
const LIVE_CALL = 'useLiveRefresh(LIVE_TOPICS.attendance, queryKeys.leave.all)';
const sourceOf = (suffix: string) => Object.entries(SOURCES).find(([path]) => path.endsWith(suffix))?.[1] ?? '';

describe('every leave screen reloads when leave changes (apply, decide, cancel, assign, rules)', () => {
  it.each([
    ['the shared list page (My Leave Requests, Leave Requests, Assigned Leave, Types, Holidays, Company Leaves, Restricted Periods)', 'shared/LeaveConfigPage.tsx'],
    ['Leave Dashboard', 'dashboard/pages/LeaveDashboardPage.tsx'],
    ['Leave Balance', 'leave-balance/pages/LeaveBalancePage.tsx'],
    ['Leave Calendar', 'calendar/pages/LeaveCalendarPage.tsx'],
  ])('%s listens to the leave live topic', (_name, file) => {
    expect(sourceOf(file)).toContain(LIVE_CALL);
  });

  it('the list pages use the shared page, so none of them needs its own subscription', () => {
    const lists = ['my-leave-requests/pages/MyLeaveRequestsPage.tsx', 'leave-requests/pages/LeaveRequestsPage.tsx', 'assigned-leave/pages/AssignedLeavePage.tsx', 'leave-types/pages/LeaveTypesPage.tsx', 'holidays/pages/HolidaysPage.tsx', 'company-leaves/pages/CompanyLeavesPage.tsx', 'restricted-leave/pages/RestrictedLeavePage.tsx'];
    for (const file of lists) expect(sourceOf(file), file).toContain('LeaveConfigPage');
  });
});
