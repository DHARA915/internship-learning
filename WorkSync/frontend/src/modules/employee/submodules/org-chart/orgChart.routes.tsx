import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Organization Chart submodule: /employee/organisation-chart */
export const orgChartRoutes: RouteObject[] = [
  { path: 'organisation-chart', handle: { crumb: 'Organization Chart', permission: P.orgChart.view }, lazy: async () => ({ Component: (await import('./pages/OrgChartPage')).default }) },
];
