import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import { useTheme } from '@/lib/theme';
import Icon, { type IconName } from './Icon';
import { Button } from './ui/Button';
import { Avatar } from './ui/Avatar';

interface NavItem { icon: IconName; label: string; to?: string; match?: RegExp }

/** Sidebar modules. Items without `to` are other HRMS modules not built in this project. */
const NAV: NavItem[] = [
  { icon: 'dashboard', label: 'Dashboard' },
  { icon: 'users', label: 'Employee', to: '/operations/employees', match: /^\/operations\/employees/ },
  { icon: 'building', label: 'Department', to: '/operations/departments' },
  { icon: 'badge', label: 'Designation', to: '/operations/designations' },
  { icon: 'mapPin', label: 'Location', to: '/operations/locations' },
  { icon: 'clock', label: 'Attendance' },
  { icon: 'calendar', label: 'Leave' },
  { icon: 'wallet', label: 'Payroll' },
  { icon: 'clipboard', label: 'Recruitment' },
  { icon: 'rocket', label: 'Onboarding' },
  { icon: 'logout', label: 'Offboarding' },
  { icon: 'chart', label: 'Performance' },
  { icon: 'report', label: 'Reports' },
];

const navItem = cva(
  'flex h-[45px] w-full items-center gap-3 rounded-lg px-3 text-base font-medium transition-colors',
  {
    variants: {
      state: {
        active: 'bg-nav-active text-white shadow-nav',
        idle: 'bg-nav-tint/[0.055] text-ink hover:bg-primary-soft hover:text-primary',
        disabled: 'cursor-not-allowed bg-nav-tint/[0.055] text-ink opacity-50',
      },
    },
  },
);

const CRUMBS: [RegExp, string[]][] = [
  [/^\/operations\/employees\/new/, ['Employee', 'Employees', 'Add Employee']],
  [/^\/operations\/employees\/\d+\/edit/, ['Employee', 'Employees', 'Edit Employee']],
  [/^\/operations\/employees\/\d+/, ['Employee', 'Employees', 'Profile']],
  [/^\/operations\/employees/, ['Employee', 'Employees']],
  [/^\/operations\/departments/, ['Employee', 'Department']],
  [/^\/operations\/designations/, ['Employee', 'Designation']],
  [/^\/operations\/locations/, ['Employee', 'Location']],
];

export default function Layout() {
  const { pathname } = useLocation();
  const { theme, toggle } = useTheme();
  const [mobileNav, setMobileNav] = useState(false);
  const crumbs = CRUMBS.find(([re]) => re.test(pathname))?.[1] ?? [];

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Sidebar */}
      <aside aria-label="Modules"
        className={cn('fixed inset-y-0 left-0 z-50 flex w-[208px] flex-col border-r border-line-header bg-surface transition-transform',
          mobileNav ? 'translate-x-0' : '-translate-x-full lg:translate-x-0')}>
        <div className="flex items-center gap-3 p-4 pb-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-surface-head text-ink-soft" title="Sidebar locked open">
            <Icon name="lock" size={16} />
          </span>
          <span className="grid h-7 w-7 place-items-center rounded-full bg-primary text-xs font-bold text-white">P</span>
          <div className="min-w-0 leading-tight">
            <div className="truncate text-base font-semibold">PeopleHub</div>
            <div className="truncate text-xxs text-ink-muted">My Company</div>
          </div>
        </div>
        <nav className="mt-4 flex-1 space-y-1 overflow-y-auto px-4 pb-4">
          {NAV.map((n) => (n.to ? (
            <NavLink key={n.label} to={n.to} onClick={() => setMobileNav(false)}
              className={({ isActive }) => navItem({ state: isActive || n.match?.test(pathname) ? 'active' : 'idle' })}>
              <Icon name={n.icon} size={18} /> {n.label}
            </NavLink>
          ) : (
            <span key={n.label} className={navItem({ state: 'disabled' })} title="Not part of this project" aria-disabled="true">
              <Icon name={n.icon} size={18} /> {n.label}
            </span>
          )))}
        </nav>
        <div className="border-t border-line-header px-4 pb-6 pt-3 text-[11px] text-ink-muted">Version 1.0.0</div>
      </aside>
      {mobileNav && <div className="fixed inset-0 z-40 bg-backdrop/35 lg:hidden" onClick={() => setMobileNav(false)} />}

      {/* Header */}
      <header className="fixed left-0 right-0 top-0 z-30 flex h-[75px] items-center justify-between gap-3 border-b border-line-header bg-surface px-5 lg:left-[208px]">
        <div className="flex min-w-0 items-center gap-3">
          <Button variant="ghost" size="iconSm" className="lg:hidden" onClick={() => setMobileNav(true)} aria-label="Open menu">
            <Icon name="menu" size={18} />
          </Button>
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[12.8px] font-medium">
            <Link to="/operations/employees" className="text-ink-soft hover:text-primary">PeopleHub</Link>
            {crumbs.map((c, i) => (
              <span key={c + i} className="flex min-w-0 items-center gap-1.5">
                <Icon name="chevronRight" size={12} className="text-ink-soft" />
                <span className={cn('truncate', i === crumbs.length - 1 ? 'text-primary' : 'text-ink-soft')}>{c}</span>
              </span>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="chip" size="chip" onClick={toggle} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Light mode' : 'Dark mode'}>
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={17} />
          </Button>
          <Button variant="chip" size="chip" className="hidden sm:inline-flex" aria-label="Settings" title="Settings"><Icon name="gear" size={17} /></Button>
          <Button variant="chip" size="chip" className="hidden sm:inline-flex" aria-label="Help" title="Help"><Icon name="help" size={17} /></Button>
          <Button variant="chip" size="chip" className="hidden sm:inline-flex" aria-label="Notifications" title="Notifications"><Icon name="bell" size={17} /></Button>
          <div className="ml-3 hidden items-center gap-3 md:flex">
            <Avatar size="md" status="online" alt="Admin" />
            <div className="leading-tight">
              <div className="text-base font-semibold">Admin</div>
              <div className="text-xs text-ink-soft">Online</div>
            </div>
          </div>
        </div>
      </header>

      <main className="min-w-0 p-4 pt-[99px] sm:p-6 sm:pt-[99px] lg:ml-[208px]">
        <Outlet />
      </main>
    </div>
  );
}
