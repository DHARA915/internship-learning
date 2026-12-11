import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Leave → Holidays: /leave/holidays */
export const holidayRoutes: RouteObject[] = [
  {
    path: 'holidays',
    lazy: async () => ({ Component: (await import('./pages/HolidaysPage')).default }),
    handle: { crumb: 'Holidays', to: '/leave/holidays', permission: P.holiday.view },
  },
];
