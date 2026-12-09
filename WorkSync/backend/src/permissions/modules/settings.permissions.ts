import { CRUD, grant, moduleHelpers, type ModuleDef } from '../permission.types.js';

/** Settings → Organization: one feature per page (key: `settings.<page>.<action>`), by list type. */
export const ORG_FEATURES = {
  companies: ['company', 'Companies'],
  departments: ['department', 'Departments'],
  'job-positions': ['job_position', 'Job Positions'],
  'job-roles': ['job_role', 'Job Roles'],
} as const;
export type OrgListType = keyof typeof ORG_FEATURES;
/** e.g. orgKey('departments', 'create') → 'settings.department.create' */
export const orgKey = (type: OrgListType, action: string) => `settings.${ORG_FEATURES[type][0]}.${action}`;

const { features, feature, keysOf } = moduleHelpers('settings');

for (const [featureKey, label] of Object.values(ORG_FEATURES)) feature('Organization', featureKey, label, CRUD);

const ORGANIZATION = Object.values(ORG_FEATURES).map(([featureKey]) => featureKey);

export const settingsPermissions: ModuleDef<Record<string, never>> = {
  key: 'settings',
  label: 'Settings',
  features,
  // Settings pages are checked through orgKey(type, action).
  keys: {},
  defaultGrants: {
    hr_executive: grant('all', ORGANIZATION.flatMap((featureKey) => keysOf(featureKey, ['view']))),
    hr_manager: grant('all', ORGANIZATION.flatMap((featureKey) => keysOf(featureKey))),
  },
};
