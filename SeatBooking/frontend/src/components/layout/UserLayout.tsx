import { NavLink, Outlet } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Logo } from './Logo';
import { NAVIGATION } from './navigation';
import { UserMenu } from './UserMenu';

export function UserLayout() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-card">
        <div className="page-container flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-8">
            <Logo />
            <nav aria-label="Main" className="hidden items-center gap-1 tablet:flex">
              {NAVIGATION.user.map(({ label, to, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end}
                  className={({ isActive }) => cn('flex h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium',
                    isActive ? 'bg-brand-soft text-brand' : 'text-muted-foreground hover:text-foreground')}>
                  <Icon className="size-4" />{label}
                </NavLink>
              ))}
            </nav>
          </div>
          <UserMenu />
        </div>
        {/* mobile nav */}
        <nav aria-label="Main mobile" className="flex gap-1 border-t border-line px-4 py-2 tablet:hidden">
          {NAVIGATION.user.map(({ label, to, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => cn('flex h-10 flex-1 items-center justify-center gap-2 rounded-lg text-sm font-medium',
                isActive ? 'bg-brand-soft text-brand' : 'text-muted-foreground')}>
              <Icon className="size-4" />{label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="page-container py-6 tablet:py-8"><Outlet /></main>
    </div>
  );
}
