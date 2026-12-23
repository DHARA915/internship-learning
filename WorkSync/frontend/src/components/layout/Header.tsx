import { visibleSettings } from '@/modules/settings';
import { Link, useMatches, useNavigate } from 'react-router';
import { ChevronDown, ChevronRight, KeyRound, Menu, Moon, Settings, ShieldCheck, Sun, LogOut, Users } from 'lucide-react';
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
    {/* Tablet and phone: only the page you are on, on one line (the full trail does not fit). On a phone it is never cut: a name that does not fit in full beside the
        clock wraps onto a second line, which this one-line box hides (the page shows its own title anyway). The empty span is what makes a long name wrap. */}
    <p aria-current="page" className="min-w-0 text-[14px] font-semibold text-primary max-md:flex max-md:h-5 max-md:flex-wrap max-md:overflow-hidden md:truncate lg:hidden">
      <span aria-hidden className="h-5 w-0 md:hidden" />
      <span className="max-md:leading-5 max-md:whitespace-nowrap">{current}</span>
    </p>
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
    <header className="fixed top-0 right-0 left-0 z-30 flex h-[75px] items-center justify-between gap-3 border-b border-line-header bg-header px-3 max-md:gap-2 sm:px-5 lg:left-[208px]">
      <div className="flex min-w-0 items-center gap-3">
        <Button variant="bare" type="button" className="lg:hidden" aria-label="Open menu" onClick={() => dispatch(toggleSidebar())}><Menu className="size-5" /></Button>
        <Breadcrumbs />
      </div>
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        <AttendanceClock />
        <Button variant="bare" type="button" className={chip} onClick={toggle} aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
          {theme === 'dark' ? <Sun className="size-4" /> : <Moon className="size-4" fill="currentColor" />}
        </Button>
        {settingsTo && (
          <Link to={settingsTo} className={chip} aria-label="Settings" title="Settings"><Settings className="size-4" /></Link>
        )}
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
