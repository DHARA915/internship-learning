import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Recruitment → Configuration: /recruitment/configuration */
export const configurationRoutes: RouteObject[] = [
  {
    path: 'configuration',
    lazy: async () => ({ Component: (await import('./pages/ConfigurationPage')).default }),
    handle: { crumb: 'Configuration', to: '/recruitment/configuration', permission: P.recruitmentConfig.view },
  },
];
