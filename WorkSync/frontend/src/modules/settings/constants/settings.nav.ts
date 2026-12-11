import { paths } from '@/routes/paths';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

export interface SettingsItem { label: string; to: string; permission: string }
export interface SettingsGroup { label: string; items: SettingsItem[] }

/** Left menu of the Settings page (Horilla layout). Items the user may not open are hidden. */
export const SETTINGS_NAV: SettingsGroup[] = [
  {
    label: 'Organization',
    items: [
      { label: 'Companies', to: paths.settings.companies(), permission: P.orgPage.companies.view },
      { label: 'Departments', to: paths.settings.departments(), permission: P.orgPage.departments.view },
      { label: 'Job Positions', to: paths.settings.jobPositions(), permission: P.orgPage['job-positions'].view },
      { label: 'Job Roles', to: paths.settings.jobRoles(), permission: P.orgPage['job-roles'].view },
    ],
  },
  {
    label: 'Employee',
    items: [
      { label: 'FAQ Tags', to: paths.settings.faqTags(), permission: P.faq.edit },
    ],
  },
  {
    label: 'Assets',
    items: [
      { label: 'Asset Categories', to: paths.settings.assetCategories(), permission: P.assetCategory.view },
    ],
  },
  {
    label: 'Users & Access',
    items: [
      { label: 'Users & logins', to: paths.settings.users(), permission: P.account.view },
      { label: 'Roles & permissions', to: paths.settings.roles(), permission: P.role.view },
    ],
  },
];

/** Groups with only the items this user may open (empty groups removed). */
export const visibleSettings = (can: (key: string) => boolean) =>
  SETTINGS_NAV.map((settingsGroup) => ({ ...settingsGroup, items: settingsGroup.items.filter((settingsItem) => can(settingsItem.permission)) })).filter((group) => group.items.length);
