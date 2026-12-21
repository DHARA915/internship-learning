import { useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { Archive, ArchiveRestore, EllipsisVertical, Settings, SquarePen, Trash2 } from 'lucide-react';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { usePageCrumb } from '@/hooks/common/usePageCrumb';
import { useListValue } from '@/hooks/store/useListValue';
import { useProfileTabs } from '@/hooks/store/useProfileTabs';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useEmployee, useEmployeeMutations } from '@/hooks/queries/employee/useEmployees';
import { useEmployeeNeighbours, usePrefetchEmployees } from '@/hooks/queries/employee/useEmployeeProfile';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { ActionDialog } from '@/components/common/ActionDialog';
import { PageLoader } from '@/components/common/PageLoader';
import { NoAccess } from '@/components/common/can';
import { ApiError } from '@/services/http/apiError';
import { ColumnChooser } from '@/components/common/ColumnChooser';
import { paths } from '@/routes/paths';
import { DEFAULT_PROFILE_TAB, type ProfileTab } from '../constants/profileTabs';
import { ProfileHeader } from '../components/profile/ProfileHeader';
import { AboutTab } from '../components/profile/AboutTab';
import { DocumentsTab } from '../components/profile/DocumentsTab';
import { WorkTypeShiftTab } from '../components/profile/WorkTypeShiftTab';
import { AttendanceTab } from '../components/profile/AttendanceTab';
import { LeaveTab } from '../components/profile/LeaveTab';
import { ProjectsTab } from '../components/profile/ProjectsTab';
import { TimesheetTab } from '../components/profile/TimesheetTab';
import { AssetsTab } from '../components/profile/AssetsTab';
import { ATTENDANCE_TAB_PERMISSIONS } from '../constants/attendanceTab';
import { LEAVE_TAB_PERMISSIONS } from '../constants/leaveTab';
import { WORK_TYPE_SHIFT_PERMISSIONS } from '../constants/workTypeShift';
import { DEFAULT_EMPLOYEE_SORT, EMPLOYEE_LIST_KEY } from '../constants/columns';
import type { EmployeeDetail, EmployeeFilters, EmployeeSortKey } from '../types/employee.types';

type Confirm = 'delete' | 'archive' | null;

function TabBody({ tab, detail }: { tab: ProfileTab; detail: EmployeeDetail }) {
  const id = detail.employee.id;
  switch (tab.live) {
    case 'about': return <AboutTab detail={detail} />;
    case 'work-type-shift': return <WorkTypeShiftTab employeeId={id} />;
    case 'attendance': return <AttendanceTab employeeId={id} />;
    case 'leave': return <LeaveTab employeeId={id} />;
    case 'documents': return <DocumentsTab employeeId={id} />;
    case 'projects': return <ProjectsTab employeeId={id} />;
    case 'timesheet': return <TimesheetTab employeeId={id} />;
    case 'assets': return <AssetsTab employeeId={id} />;
  }
}

/** /employee/employee-view/:id — Horilla profile: header card + tabs (?tab=…), ‹ › through the current list. */
export default function EmployeeProfilePage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const [search, setSearch] = useSearchParams();
  // Keeps the current employee on screen while ‹ › loads the next one (no full-page loader flash).
  const { data, isPending, isError, error, isPlaceholderData } = useEmployee(id, { keepPrevious: true });
  const mutations = useEmployeeMutations();
  const [confirm, setConfirm] = useState<Confirm>(null);

  // ‹ › follow the list page's filters and sort.
  const [listSort] = useListValue<EmployeeSortKey>(EMPLOYEE_LIST_KEY, 'sort', DEFAULT_EMPLOYEE_SORT);
  const [listOrder] = useListValue<'asc' | 'desc'>(EMPLOYEE_LIST_KEY, 'order', 'asc');
  const [listSearch] = useListValue<string>(EMPLOYEE_LIST_KEY, 'search', '');
  const [listFilters] = useListValue<EmployeeFilters>(EMPLOYEE_LIST_KEY, 'filters', {});
  const listParams = useMemo(() => ({ sort: listSort, order: listOrder, search: listSearch || undefined, ...listFilters }), [listSort, listOrder, listSearch, listFilters]);
  const { data: ids } = useEmployeeNeighbours(listParams);
  const position = ids?.indexOf(id) ?? -1;
  const prevId = position > 0 ? ids![position - 1] : undefined;
  const nextId = position >= 0 && ids && position < ids.length - 1 ? ids[position + 1] : undefined;

  const name = data ? `${data.summary.full_name}${data.employee.badge_id ? ` (${data.employee.badge_id})` : ''}` : undefined;
  useDocumentTitle(data?.summary.full_name ?? 'Employee');
  usePageCrumb(name);

  // ⋮ chooser: shown tabs + order. A hidden (or unknown) ?tab= falls back to About.
  const { tabs: allTabs, chooser } = useProfileTabs();
  const { can, reaches, isSelf } = usePermission();
  // Documents tab needs its own view permission. Work Type & Shift opens when any of its lists (requests, swaps, rotations) may be
  // viewed for this employee; Attendance and Leave likewise. Projects has no gate: it is read-only informational, shown on every
  // profile for every role. Timesheet only ever shows on your own profile. Assets follows the Asset module's own reach: HR (any scope)
  // or your own "My Assets" — a reporting manager has neither for someone else, so they never get this tab.
  const tabNeeds: Record<string, string[]> = { documents: [PERMISSIONS.document.view], 'work-type-shift': WORK_TYPE_SHIFT_PERMISSIONS, attendance: ATTENDANCE_TAB_PERMISSIONS, leave: LEAVE_TAB_PERMISSIONS };
  const canSeeAssets = reaches(PERMISSIONS.asset.view, id) || (isSelf(id) && can(PERMISSIONS.myAsset.view));
  const tabs = allTabs.filter((allTab) => {
    if (allTab.live === 'timesheet') return isSelf(id) && can(PERMISSIONS.timesheet.view);
    if (allTab.live === 'assets') return canSeeAssets;
    if (allTab.live === 'projects') return true;
    return !tabNeeds[allTab.live] || tabNeeds[allTab.live]!.some((tabNeed) => reaches(tabNeed, id));
  });
  const tabId = tabs.some((tab) => tab.id === search.get('tab')) ? search.get('tab')! : DEFAULT_PROFILE_TAB;
  usePrefetchEmployees([prevId, nextId], tabId);
  const selectTab = (text: string) => setSearch(text === DEFAULT_PROFILE_TAB ? {} : { tab: text }, { replace: true });

  if (isPending) return <PageLoader inline />;
  if (isError && error instanceof ApiError && error.status === 403) return <NoAccess />;
  if (isError) return <p className="p-10 text-center text-destructive">{(error as Error).message}</p>;
  const active = data.employee.is_active;

  const runConfirm = () => {
    if (confirm === 'delete') mutations.remove.mutate([id], {
      onSuccess: () => { toast.success('Employee deleted successfully.'); navigate(paths.employee.list(), { replace: true }); },
      onError: (err) => { toast.error(err.message); setConfirm(null); },
    });
    else mutations.setActive.mutate({ ids: [id], isActive: !active }, {
      onSuccess: () => { toast.success(active ? 'Employee archived successfully.' : 'Employee un-archived successfully.'); setConfirm(null); },
      onError: (err) => { toast.error(err.message); setConfirm(null); },
    });
  };

  // Nobody archives or deletes their own record (separation of duties; the server enforces it too).
  const self = isSelf(id);
  const canEdit = reaches(PERMISSIONS.employee.edit, id);
  const canArchive = reaches(PERMISSIONS.employee.archive, id) && !self;
  const canDelete = reaches(PERMISSIONS.employee.delete, id) && !self;
  const settings = !(canEdit || canArchive || canDelete) ? null : (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Employee actions" title="Employee actions"
        className="grid size-9 place-items-center rounded-lg border border-border bg-card hover:border-primary-line hover:text-primary data-[state=open]:border-primary-line data-[state=open]:text-primary">
        <Settings className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {canEdit && <DropdownMenuItem onSelect={() => navigate(paths.employee.edit(id))}><SquarePen className="size-3.5" /> Edit</DropdownMenuItem>}
        {canArchive && <DropdownMenuItem onSelect={() => setConfirm('archive')}>
          {active ? <><Archive className="size-3.5" /> Archive</> : <><ArchiveRestore className="size-3.5" /> Un-archive</>}
        </DropdownMenuItem>}
        {canDelete && <><DropdownMenuSeparator /><DropdownMenuItem tone="danger" onSelect={() => setConfirm('delete')}><Trash2 className="size-3.5" /> Delete</DropdownMenuItem></>}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <div className="mx-auto max-w-[1600px] space-y-4" aria-busy={isPlaceholderData}>
      <ProfileHeader detail={data} settings={settings} prevId={prevId} nextId={nextId} />
      <Tabs value={tabId} onValueChange={selectTab} className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl bg-card px-5 py-4 shadow-card">
          <TabsList aria-label="Employee sections" className="flex-1">
            {tabs.map((tab) => <TabsTrigger key={tab.id} value={tab.id}>{tab.label}</TabsTrigger>)}
          </TabsList>
          <ColumnChooser {...chooser} noun="tabs" triggerLabel="Show, hide, or reorder tabs" triggerIcon={<EllipsisVertical className="size-4" />}
            triggerClassName="grid size-8 shrink-0 place-items-center rounded-lg border border-border bg-card hover:border-primary-line hover:text-primary data-[state=open]:border-primary-line data-[state=open]:text-primary" />
        </div>
        {tabs.map((tab) => (
          <TabsContent key={tab.id} value={tab.id} className="rounded-xl bg-card p-5 shadow-card">
            <TabBody tab={tab} detail={data} />
          </TabsContent>
        ))}
      </Tabs>
      <ActionDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)} busy={mutations.remove.isPending || mutations.setActive.isPending}
        confirmLabel={confirm === 'delete' ? 'Delete' : active ? 'Archive' : 'Un-archive'}
        message={confirm === 'delete' ? `Do you want to delete "${data.summary.full_name}"? This cannot be undone.`
          : `Do you want to ${active ? 'archive' : 'un-archive'} "${data.summary.full_name}"?`}
        onConfirm={runConfirm} />
    </div>
  );
}
