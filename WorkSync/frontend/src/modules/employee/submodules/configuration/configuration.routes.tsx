import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Employee → Configuration (Horilla "employee-settings-view"); the tab is ?tab=shifts etc. */
export const configurationRoutes: RouteObject[] = [
  {
    path: 'employee-settings-view',
    handle: { crumb: 'Configuration', permission: P.configuration.view },
    lazy: async () => ({ Component: (await import('./pages/ConfigurationPage')).default }),
  },
];
