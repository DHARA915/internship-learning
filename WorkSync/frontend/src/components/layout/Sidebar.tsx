import { useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { Lock } from 'lucide-react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/cn';
import { visibleNavigation, isChildActive as childActive, isModuleActive as itemActive } from '@/config/navigation';
import { usePermission } from '@/hooks/auth/usePermission';
import { APP_LOGO, APP_NAME } from '@/constants/app';
import { useAppDispatch, useAppSelector } from '@/hooks/store/useAppStore';
import { setSidebarOpen } from '@/store/slices/ui.slice';

const navItem = cva('flex h-[45px] w-full items-center gap-3 rounded-lg px-3 text-base font-medium transition-colors', {
  variants: {
    state: {
      active: 'bg-nav-active text-white shadow-nav',
      idle: 'bg-foreground/[0.055] text-foreground hover:bg-accent hover:text-primary',
    },
  },
});

/** Flyout only where there is room beside the sidebar and a pointer that hovers (desktop); phones / tablets use the ⋮ submodule menu. */
const canFlyout = () => window.matchMedia('(min-width: 1024px) and (hover: hover)').matches;

/** Horilla sidebar: pill items; modules with children show a flyout submenu on hover / focus. */
export function Sidebar() {
  const { pathname } = useLocation();
  const open = useAppSelector((state) => state.ui.sidebarOpen);
  const dispatch = useAppDispatch();
  const [flyout, setFlyout] = useState<{ label: string; top: number } | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const { can } = usePermission();
  const NAVIGATION = visibleNavigation(can);

  const show = (label: string, element: HTMLElement) => {
    clearTimeout(closeTimer.current);
    if (!canFlyout()) return;
    setFlyout({ label, top: element.getBoundingClientRect().top });
  };
  const hide = () => { closeTimer.current = setTimeout(() => setFlyout(null), 150); };
  const close = () => { setFlyout(null); dispatch(setSidebarOpen(false)); };
  const current = NAVIGATION.find((currentNavItem) => currentNavItem.label === flyout?.label);

  return (
    <>
      <aside aria-label="Modules"
        className={cn('fixed inset-y-0 left-0 z-40 flex w-[208px] flex-col border-r border-line-header bg-sidebar text-sidebar-foreground transition-transform',
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0')}>
        <div className="flex items-center gap-3 p-4">
          <span className="grid size-8 place-items-center rounded-lg bg-muted text-text-soft" title="Sidebar locked"><Lock className="size-4" /></span>
          <img src={APP_LOGO} alt="" className="size-7 rounded-full bg-white object-contain" />
          <div className="min-w-0 leading-tight">
            <div className="truncate text-base font-semibold">{APP_NAME}</div>
            <div className="truncate text-xxs text-muted-foreground">My Company</div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-4 pb-4">
          {NAVIGATION.map((currentNavItem) => {
            const Icon = currentNavItem.icon;
            const state = itemActive(currentNavItem, pathname) ? 'active' : 'idle';
            if (currentNavItem.children) {
              const first = currentNavItem.children.find((navChild) => navChild.label === 'Employees') ?? currentNavItem.children.find((navChild) => navChild.permission) ?? currentNavItem.children[0]!;
              return (
                <Link key={currentNavItem.label} to={first.to} className={navItem({ state })} aria-haspopup="menu" aria-expanded={flyout?.label === currentNavItem.label}
                  onMouseEnter={(event) => show(currentNavItem.label, event.currentTarget)} onMouseLeave={hide}
                  onFocus={(event) => show(currentNavItem.label, event.currentTarget)} onBlur={hide} onClick={close}>
                  <Icon className="size-[18px]" /> {currentNavItem.label}
                </Link>
              );
            }
            if (currentNavItem.to) {
              return (
                <NavLink key={currentNavItem.label} to={currentNavItem.to} className={navItem({ state })} onClick={close}>
                  <Icon className="size-[18px]" /> {currentNavItem.label}
                </NavLink>
              );
            }
            return (
              <span key={currentNavItem.label} className={cn(navItem({ state: 'idle' }), 'cursor-default')} title="Coming soon" aria-disabled="true">
                <Icon className="size-[18px]" /> {currentNavItem.label}
              </span>
            );
          })}
        </nav>
        <div className="border-t border-line-header px-4 pt-3 pb-6 text-[11px] text-muted-foreground">Version 1.0.0</div>
      </aside>

      {current?.children && flyout && (
        <div role="menu" aria-label={`${current.label} menu`} onMouseEnter={() => clearTimeout(closeTimer.current)} onMouseLeave={hide}
          style={{ top: Math.min(flyout.top, window.innerHeight - 260) }}
          className="fixed left-[214px] z-50 w-max min-w-[200px] rounded-[10px] border border-border bg-popover p-1.5 shadow-[0_8px_24px_-4px_rgb(15_23_42/0.12)] animate-in fade-in-0">
          <ul className="space-y-0.5">
            {current.children.map((navChild) => (
              <li key={navChild.to}>
                <Link to={navChild.to} role="menuitem" onClick={close} onFocus={() => clearTimeout(closeTimer.current)} onBlur={hide}
                  className={cn('block truncate rounded-md px-3 py-1.5 text-[13px] transition-colors',
                    childActive(navChild, pathname) ? 'bg-primary font-semibold text-white shadow-[0_4px_14px_-4px_rgb(20_20_30/0.25)]' : 'text-text-soft outline-none hover:bg-accent hover:text-primary focus-visible:bg-accent focus-visible:text-primary')}>
                  {navChild.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      {open && <div className="fixed inset-0 z-30 bg-backdrop lg:hidden" onClick={() => dispatch(setSidebarOpen(false))} />}
    </>
  );
}
