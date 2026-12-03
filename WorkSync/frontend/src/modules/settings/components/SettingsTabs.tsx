import { NavLink } from 'react-router';
import { cn } from '@/lib/cn';
import { paths } from '@/routes/paths';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';

const TABS = [
  { to: paths.settings.users(), label: 'Users & logins', permission: P.account.view },
  { to: paths.settings.roles(), label: 'Roles & permissions', permission: P.role.view },
];

/** Tabs between the Settings pages the user may open. */
export function SettingsTabs() {
  const { can } = usePermission();
  const tabs = TABS.filter((t) => can(t.permission));
  if (tabs.length < 2) return null;
  return (
    <nav aria-label="Settings" className="mb-5 flex gap-1 border-b border-border">
      {tabs.map((t) => (
        <NavLink key={t.to} to={t.to} className={({ isActive }) => cn('-mb-px border-b-2 px-4 py-2 text-[13px] font-medium transition-colors',
          isActive ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}
