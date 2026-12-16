import { useState } from 'react';
import { Navigate, NavLink, Outlet, useLocation } from 'react-router';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import { usePermission } from '@/hooks/auth/usePermission';
import { FormField } from '@/components/common/form-field';
import { NoAccess } from '@/components/common/can';
import { visibleSettings } from '../constants/settings.nav';
import { Button } from '@/components/ui/button';

/** /settings/*: Horilla "Settings" card on the left (search + collapsible groups), the chosen page on the right. */
export default function SettingsLayout() {
  const { can } = usePermission();
  const { pathname } = useLocation();
  const groups = visibleSettings(can);
  const [search, setSearch] = useState('');
  const [closed, setClosed] = useState<Record<string, boolean>>({});

  if (!groups.length) return <NoAccess />;
  if (pathname.replace(/\/$/, '') === '/settings') return <Navigate to={groups[0]!.items[0]!.to} replace />;

  const queryBuilder = search.trim().toLowerCase();
  const shown = groups.map((group) => ({ ...group, items: group.items.filter((settingsItem) => !queryBuilder || settingsItem.label.toLowerCase().includes(queryBuilder) || group.label.toLowerCase().includes(queryBuilder)) }))
    .filter((group) => group.items.length);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside aria-label="Settings menu" className="rounded-xl bg-card p-4 shadow-card lg:sticky lg:top-4">
        <h1 className="mb-3 text-lg font-semibold">Settings</h1>
        <FormField type="search" name="search" value={search} onChange={setSearch} placeholder="Search settings..." inputClassName="mb-3 w-full sm:w-full" />
        <nav className="space-y-1">
          {shown.map((currentShown) => {
            const open = !!queryBuilder || !closed[currentShown.label];
            return (
              <div key={currentShown.label}>
                <Button variant="bare" type="button" aria-expanded={open} onClick={() => setClosed((previousClosed) => ({ ...previousClosed, [currentShown.label]: open }))}
                  className="flex w-full items-center justify-between rounded-md px-2 py-2 text-[13px] font-medium text-primary hover:bg-accent">
                  {currentShown.label}<ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
                </Button>
                {open && (
                  <ul className="mb-1 space-y-0.5 pl-3">
                    {currentShown.items.map((settingsItem) => (
                      <li key={settingsItem.to}>
                        <NavLink to={settingsItem.to} className={({ isActive }) => cn('block rounded-md px-2 py-1.5 text-[13px] transition-colors',
                          isActive ? 'font-medium text-primary' : 'text-foreground/80 hover:text-primary')}>
                          {settingsItem.label}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}
          {!shown.length && <p className="px-2 py-3 text-xs text-muted-foreground">No settings match “{search}”.</p>}
        </nav>
      </aside>
      <section className="min-w-0"><Outlet /></section>
    </div>
  );
}
