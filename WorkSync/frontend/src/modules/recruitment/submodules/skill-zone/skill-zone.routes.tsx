import type { RouteObject } from 'react-router';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

/** Recruitment → Skill Zone: /recruitment/skill-zone */
export const skillZoneRoutes: RouteObject[] = [
  {
    path: 'skill-zone',
    lazy: async () => ({ Component: (await import('./pages/SkillZonePage')).default }),
    handle: { crumb: 'Skill Zone', to: '/recruitment/skill-zone', permission: P.skillZone.view },
  },
];
