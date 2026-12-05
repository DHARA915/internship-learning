import type { RouteObject } from 'react-router';
import { POLICIES_DISCIPLINE_PERMISSION } from './constants/policiesDiscipline.tabs';

/** Employee → Policies & Discipline (Horilla "policies-discipline"); the tab is ?tab=policies etc. */
export const policiesDisciplineRoutes: RouteObject[] = [
  {
    path: 'policies-discipline',
    handle: { crumb: 'Policies & Discipline', permission: POLICIES_DISCIPLINE_PERMISSION },
    lazy: async () => ({ Component: (await import('./pages/PoliciesDisciplinePage')).default }),
  },
];
