import type { RouteObject } from 'react-router';

/** Organization Chart submodule: /employee/organisation-chart */
export const orgChartRoutes: RouteObject[] = [
  { path: 'organisation-chart', handle: { crumb: 'Organization Chart' }, lazy: async () => ({ Component: (await import('./pages/OrgChartPage')).default }) },
];
