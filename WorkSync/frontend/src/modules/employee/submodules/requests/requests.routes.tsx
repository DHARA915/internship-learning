import type { RouteObject } from 'react-router';
import { REQUESTS_PERMISSION } from './constants/requests.tabs';

/** Employee → Requests (Horilla "requests"); the tab is ?tab=shift-request etc. */
export const requestsRoutes: RouteObject[] = [
  {
    path: 'requests',
    handle: { crumb: 'Requests', permission: REQUESTS_PERMISSION },
    lazy: async () => ({ Component: (await import('./pages/RequestsPage')).default }),
  },
];
