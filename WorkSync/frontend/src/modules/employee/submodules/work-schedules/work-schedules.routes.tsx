import type { RouteObject } from 'react-router';
import { WORK_SCHEDULES_PERMISSION } from './constants/workSchedules.tabs';

/** Employee → Work Schedules (Horilla "work-schedules"); the tab is ?tab=rotating-shift etc. */
export const workSchedulesRoutes: RouteObject[] = [
  {
    path: 'work-schedules',
    handle: { crumb: 'Work Schedules', permission: WORK_SCHEDULES_PERMISSION },
    lazy: async () => ({ Component: (await import('./pages/WorkSchedulesPage')).default }),
  },
];
