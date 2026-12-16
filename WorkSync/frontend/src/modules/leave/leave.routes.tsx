import { Navigate, type RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Leave module base route: /leave/* (Horilla leave menu). The pages built so far are the configuration the other leave pages rely on. */
export const leaveRoutes: RouteObject = {
  path: 'leave',
  handle: { crumb: 'Leave', to: '/leave/dashboard' },
  children: [
    { index: true, element: <Navigate to="dashboard" replace /> },
    // Leave → Dashboard: /leave/dashboard
    {
      path: 'dashboard',
      lazy: async () => ({ Component: (await import('./submodules/dashboard/pages/LeaveDashboardPage')).default }),
      handle: { crumb: 'Dashboard', to: '/leave/dashboard', permission: P.leaveDashboard.view },
    },
    // Leave → My Leave Requests: /leave/my-leave-requests
    {
      path: 'my-leave-requests',
      lazy: async () => ({ Component: (await import('./submodules/my-leave-requests/pages/MyLeaveRequestsPage')).default }),
      handle: { crumb: 'My Leave Requests', to: '/leave/my-leave-requests', permission: P.myLeaveRequest.view },
    },
    // Leave → Leave Requests: /leave/leave-requests
    {
      path: 'leave-requests',
      lazy: async () => ({ Component: (await import('./submodules/leave-requests/pages/LeaveRequestsPage')).default }),
      handle: { crumb: 'Leave Requests', to: '/leave/leave-requests', permission: P.leaveRequest.view },
    },
    // Leave → Calendar: /leave/calendar
    {
      path: 'calendar',
      lazy: async () => ({ Component: (await import('./submodules/calendar/pages/LeaveCalendarPage')).default }),
      handle: { crumb: 'Calendar', to: '/leave/calendar', permission: P.leaveCalendar.view },
    },
    // Leave → Leave Balance: /leave/leave-balance
    {
      path: 'leave-balance',
      lazy: async () => ({ Component: (await import('./submodules/leave-balance/pages/LeaveBalancePage')).default }),
      handle: { crumb: 'Leave Balance', to: '/leave/leave-balance', permission: P.leaveBalance.view },
    },
    // Leave → Assigned Leave (HR and admin): /leave/assigned-leave
    {
      path: 'assigned-leave',
      lazy: async () => ({ Component: (await import('./submodules/assigned-leave/pages/AssignedLeavePage')).default }),
      handle: { crumb: 'Assigned Leave', to: '/leave/assigned-leave', permission: P.assignedLeave.view },
    },
    // Leave → Leave Types: /leave/leave-types
    {
      path: 'leave-types',
      lazy: async () => ({ Component: (await import('./submodules/leave-types/pages/LeaveTypesPage')).default }),
      handle: { crumb: 'Leave Types', to: '/leave/leave-types', permission: P.leaveType.view },
    },
    // Leave → Holidays: /leave/holidays
    {
      path: 'holidays',
      lazy: async () => ({ Component: (await import('./submodules/holidays/pages/HolidaysPage')).default }),
      handle: { crumb: 'Holidays', to: '/leave/holidays', permission: P.holiday.view },
    },
    // Leave → Company Leaves: /leave/company-leaves
    {
      path: 'company-leaves',
      lazy: async () => ({ Component: (await import('./submodules/company-leaves/pages/CompanyLeavesPage')).default }),
      handle: { crumb: 'Company Leaves', to: '/leave/company-leaves', permission: P.companyLeave.view },
    },
    // Leave → Restricted Leave: /leave/restricted-leave
    {
      path: 'restricted-leave',
      lazy: async () => ({ Component: (await import('./submodules/restricted-leave/pages/RestrictedLeavePage')).default }),
      handle: { crumb: 'Restricted Leave', to: '/leave/restricted-leave', permission: P.restrictedPeriod.view },
    },
  ],
};
