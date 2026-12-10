import { visibleSettings } from '@/modules/settings';
import { Link, useMatches, useNavigate } from 'react-router';
import { Bell, ChevronDown, ChevronRight, CircleHelp, KeyRound, Menu, Moon, Settings, ShieldCheck, Sun, LogOut, Users } from 'lucide-react';
import { cn } from '@/lib/cn';
import { APP_NAME } from '@/constants/app';
import { useTheme } from '@/hooks/common/useTheme';
import { useCurrentUser } from '@/hooks/queries/auth/useCurrentUser';
import { useLogout, isCheckedInBlock } from '@/hooks/queries/auth/useLogout';
import { useAttendanceClock } from '@/hooks/queries/attendance/useAttendanceClock';
import { AttendanceClock } from './AttendanceClock';
import { toast } from 'sonner';
import { useAppDispatch, useAppSelector } from '@/hooks/store/useAppStore';
import { toggleSidebar } from '@/store/slices/ui.slice';
import { paths } from '@/routes/paths';
import { Avatar } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { usePermission, PERMISSIONS as P } from '@/hooks/auth/usePermission';
import { Button } from '@/components/ui/button';

const chip = 'grid size-10 place-items-center sm:size-12 rounded-full bg-accent text-accent-foreground transition-colors hover:bg-primary hover:text-white';

/** Crumbs come from route `handle: { crumb, to? }`. */
function Breadcrumbs() {
  const crumbs = useMatches()
    .map((uiMatch) => uiMatch.handle as { crumb?: string; to?: string } | undefined)
    .filter((crumb): crumb is { crumb: string; to?: string } => !!crumb?.crumb);
  const pageCrumb = useAppSelector((state) => state.ui.pageCrumb);
  if (pageCrumb && crumbs.length) crumbs[crumbs.length - 1] = { crumb: pageCrumb };
  const current = crumbs.at(-1)?.crumb ?? APP_NAME;
  return (
    <>
    {/* Tablet and phone: only the page you are on, on one line (the full trail does not fit). */}
    <p aria-current="page" className="min-w-0 truncate text-[14px] font-semibold text-primary lg:hidden">{current}</p>
    <nav aria-label="Breadcrumb" className="hidden min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12.8px] font-medium lg:flex">
      <Link to={paths.root()} className="whitespace-nowrap text-foreground/80 hover:text-primary">{APP_NAME}</Link>
      {crumbs.map((crumb, index) => (
        <span key={crumb.crumb + index} className="inline-flex min-w-0 max-w-full items-center gap-1.5">
          <ChevronRight className="size-3 shrink-0" />
          {crumb.to && index < crumbs.length - 1
            ? <Link to={crumb.to} className="whitespace-nowrap text-foreground/80 hover:text-primary">{crumb.crumb}</Link>
            : <span className={cn('truncate', index === crumbs.length - 1 ? 'text-primary' : 'text-foreground/80')}>{crumb.crumb}</span>}
        </span>
      ))}
    </nav>
    </>
  );
}

export function Header() {
  const { theme, toggle } = useTheme();
  const { data: session } = useCurrentUser();
  const user = session?.user;
  const { can, roles, employeeId } = usePermission();
  // Signing out is refused while the clock runs (the server checks it too).
  const checkedIn = useAttendanceClock(can(P.attendanceClock.use) && employeeId !== null).data?.status === 'running';
  const settingsTo = visibleSettings(can).length ? '/settings' : null;
  const roleLabel = roles.filter((role) => role.key !== 'employee').map((role) => role.name).at(-1) ?? 'Employee';
  const logout = useLogout();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  return (
    <header className="fixed top-0 right-0 left-0 z-30 flex h-[75px] items-center justify-between gap-3 border-b border-line-header bg-header px-3 sm:px-5 lg:left-[208px]">
      <div className="flex min-w-0 items-center gap-3">
        <Button variant="bare" type="button" className="lg:hidden" aria-label="Open menu" onClick={() => dispatch(toggleSidebar())}><Menu className="size-5" /></Button>
        <Breadcrumbs />
      </div>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <AttendanceClock />
        <Button variant="bare" type="button" className={cn(chip, 'hidden lg:grid')} onClick={toggle} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
          {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" fill="currentColor" />}
        </Button>
        {settingsTo && (
          <Link to={settingsTo} className={cn(chip, 'hidden lg:grid')} aria-label="Settings" title="Settings"><Settings className="size-4" /></Link>
        )}
        <Button variant="bare" type="button" className={cn(chip, 'hidden lg:grid')} aria-label="Help"><CircleHelp className="size-4" /></Button>
        <Button variant="bare" type="button" className={cn(chip, 'hidden lg:grid')} aria-label="Notifications"><Bell className="size-4" fill="currentColor" /></Button>
        {/* Tablet and phone: screen mode, settings, help and notifications are one bell menu, so the bar stays tidy. */}
        <DropdownMenu>
          <DropdownMenuTrigger className={cn(chip, 'lg:hidden')} aria-label="Notifications and options"><Bell className="size-4" fill="currentColor" /></DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem disabled><Bell className="size-4" /> No new notifications</DropdownMenuItem>
            <DropdownMenuItem onSelect={toggle}>
              {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" />} {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </DropdownMenuItem>
            {settingsTo && <DropdownMenuItem onSelect={() => navigate(settingsTo)}><Settings className="size-4" /> Settings</DropdownMenuItem>}
            <DropdownMenuItem><CircleHelp className="size-4" /> Help</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <DropdownMenu>
          <DropdownMenuTrigger className="ml-1 flex items-center sm:ml-3 gap-3 rounded-md text-left outline-none" aria-label="Account menu">
            <Avatar size="md" status="online" alt={user?.fullName} />
            <span className="hidden leading-tight md:block">
              <span className="block text-base font-semibold">{user?.fullName}</span>
              <span className="block text-xs text-text-soft">{roleLabel}</span>
            </span>
            <ChevronDown className="hidden size-4 md:block" />
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={() => navigate(paths.changePassword())}>
              <KeyRound className="size-4" /> Change password
            </DropdownMenuItem>
            {can(P.account.view) && (
              <DropdownMenuItem onSelect={() => navigate(paths.settings.users())}><Users className="size-4" /> Users & logins</DropdownMenuItem>
            )}
            {can(P.role.view) && (
              <DropdownMenuItem onSelect={() => navigate(paths.settings.roles())}><ShieldCheck className="size-4" /> Roles & permissions</DropdownMenuItem>
            )}
            <DropdownMenuItem tone="danger" disabled={logout.isPending}
              onSelect={() => {
                if (checkedIn) { toast.error('You are still checked in. Check out first, then log out.'); return; }
                logout.mutate(undefined, {
                  onSuccess: () => navigate(paths.login(), { replace: true }),
                  onError: (error) => (isCheckedInBlock(error) ? toast.error(error.message) : navigate(paths.login(), { replace: true })),
                });
              }}>
              <LogOut className="size-4" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
