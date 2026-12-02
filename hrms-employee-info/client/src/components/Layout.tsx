import { NavLink, Outlet } from 'react-router-dom';
import { cva } from 'class-variance-authority';
import Icon, { type IconName } from './Icon';
import { Button } from './ui/Button';
import { tabVariants } from './ui/Tabs';

const SIDEBAR: { icon: IconName; label: string; active?: boolean }[] = [
  { icon: 'home', label: 'Home' },
  { icon: 'users', label: 'Onboarding' },
  { icon: 'calendar', label: 'Leave Tracker' },
  { icon: 'clock', label: 'Attendance' },
  { icon: 'chart', label: 'Performance' },
  { icon: 'file', label: 'Files' },
  { icon: 'briefcase', label: 'Operations', active: true },
  { icon: 'settings', label: 'Settings' },
];

const TABS = [
  { to: '/operations/employees', label: 'Employee Information' },
  { to: '/operations/departments', label: 'Department' },
  { to: '/operations/designations', label: 'Designation' },
  { to: '/operations/locations', label: 'Location' },
];

const sideItem = cva(
  'flex w-full flex-col items-center gap-1 border-l-[3px] px-1 py-2.5 text-[10.5px] transition-colors',
  {
    variants: {
      active: {
        true: 'border-sidebar-accent bg-sidebar-active text-white',
        false: 'cursor-default border-transparent opacity-70',
      },
    },
  },
);

export default function Layout() {
  return (
    <div className="flex min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-20 flex w-14 flex-col items-center bg-sidebar text-sidebar-fg sm:w-[76px]" aria-label="Modules">
        <div className="grid h-[52px] place-items-center" title="PeopleHub">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-sidebar-accent to-primary text-base font-bold text-white">P</span>
        </div>
        <nav className="flex w-full flex-col">
          {SIDEBAR.map((s) => (
            <button key={s.label} type="button" className={sideItem({ active: !!s.active })} title={s.label}
              disabled={!s.active} aria-current={s.active ? 'page' : undefined}>
              <Icon name={s.icon} size={20} />
              <span className="hidden sm:inline">{s.label}</span>
            </button>
          ))}
        </nav>
      </aside>

      <div className="ml-14 flex min-w-0 flex-1 flex-col sm:ml-[76px]">
        <header className="flex h-[52px] items-center justify-between border-b border-line bg-surface px-5">
          <div className="flex items-center gap-2 text-lg">
            <strong>PeopleHub</strong>
            <span className="text-line-strong">/</span>
            <span>Operations</span>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="iconSm" title="Notifications" aria-label="Notifications"><Icon name="bell" size={18} /></Button>
            <div className="grid h-[30px] w-[30px] place-items-center rounded-full bg-ink-soft text-[11px] font-bold text-white" title="Admin">AD</div>
          </div>
        </header>
        <nav className="flex gap-1 overflow-x-auto border-b border-line bg-surface px-4" aria-label="Operations">
          {TABS.map((t) => (
            <NavLink key={t.to} to={t.to} className={({ isActive }) => tabVariants({ active: isActive, size: 'lg' })}>
              {t.label}
            </NavLink>
          ))}
        </nav>
        <main className="min-w-0 flex-1 p-2.5 sm:p-4">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
