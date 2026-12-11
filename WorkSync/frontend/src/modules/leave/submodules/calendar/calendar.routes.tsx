import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Leave → Calendar: /leave/calendar */
export const leaveCalendarRoutes: RouteObject[] = [
  {
    path: 'calendar',
    lazy: async () => ({ Component: (await import('./pages/LeaveCalendarPage')).default }),
    handle: { crumb: 'Calendar', to: '/leave/calendar', permission: P.leaveCalendar.view },
  },
];
