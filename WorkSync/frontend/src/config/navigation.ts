import type { LucideIcon } from 'lucide-react';
import {
  LayoutGrid, Users, CircleCheckBig, CircleX, Wallet, Smartphone, Rocket, LogOut, ClipboardList, TrendingUp, Building2, Monitor, Headset, FileText,
} from 'lucide-react';
import { PERMISSIONS as P, type PermissionReq } from '@/hooks/auth/usePermission';
import { POLICIES_DISCIPLINE_PERMISSION, REQUESTS_PERMISSION, WORK_SCHEDULES_PERMISSION } from '@/modules/employee';

export interface NavChild {
  label: string;
  to: string;
  /** extra URL prefixes that keep this item highlighted */
  match?: string[];
  /** Shown only with this permission (any of several). Pages not built yet have none. */
  permission?: PermissionReq;
}
export interface NavItem { label: string; icon: LucideIcon; to?: string; children?: NavChild[] }

/** Sidebar: modules and their submenus (shown in a flyout on hover, as in Horilla). */
export const NAVIGATION: NavItem[] = [
  { label: 'Dashboard', icon: LayoutGrid, to: '/dashboard' },
  {
    label: 'Employee',
    icon: Users,
    children: [
      { label: 'Dashboard', to: '/employee/dashboard', permission: P.dashboard.view },
      { label: 'Employees', to: '/employee/employee-view', match: ['/employee/employee-view-new', '/employee/employee-view-update'], permission: P.employee.view },
      { label: 'Organization Chart', to: '/employee/organisation-chart', permission: P.orgChart.view },
      { label: 'Requests', to: '/employee/requests', permission: REQUESTS_PERMISSION },
      { label: 'Work Schedules', to: '/employee/work-schedules', permission: WORK_SCHEDULES_PERMISSION },
      { label: 'Policies & Discipline', to: '/employee/policies-discipline', permission: POLICIES_DISCIPLINE_PERMISSION },
      { label: 'Configuration', to: '/employee/employee-settings-view', permission: P.configurationAny },
    ],
  },
  {
    label: 'Attendance',
    icon: CircleCheckBig,
    children: [
      { label: 'Dashboard', to: '/attendance/dashboard', permission: P.attendanceDashboard.view },
      { label: 'Attendances', to: '/attendance/attendances', permission: [P.myAttendance.view, P.attendance.view] },
      { label: 'Attendance Requests', to: '/attendance/attendance-requests', permission: P.attendanceRequest.view },
      { label: 'Calendar', to: '/attendance/calendar', permission: P.attendanceCalendar.view },
      { label: 'Check-in / Check-out', to: '/attendance/check-in-check-out', permission: P.attendanceActivity.view },
    ],
  },
  {
    label: 'Leave',
    icon: CircleX,
    children: [
      { label: 'Dashboard', to: '/leave/dashboard', permission: P.leaveDashboard.view },
      { label: 'My Leave Requests', to: '/leave/my-leave-requests', permission: P.myLeaveRequest.view },
      { label: 'Leave Requests', to: '/leave/leave-requests', permission: P.leaveRequest.view },
      { label: 'Leave Balance', to: '/leave/leave-balance', permission: P.leaveBalance.view },
      { label: 'Assigned Leave', to: '/leave/assigned-leave', permission: P.assignedLeave.view },
      { label: 'Leave Types', to: '/leave/leave-types', permission: P.leaveType.view },
      { label: 'Holidays', to: '/leave/holidays', permission: P.holiday.view },
      { label: 'Company Leaves', to: '/leave/company-leaves', permission: P.companyLeave.view },
      { label: 'Restricted Leave', to: '/leave/restricted-leave', permission: P.restrictedPeriod.view },
      { label: 'Calendar', to: '/leave/calendar', permission: P.leaveCalendar.view },
    ],
  },
  {
    label: 'Assets',
    icon: Monitor,
    children: [
      { label: 'Dashboard', to: '/assets/dashboard', permission: P.assetDashboard.view },
      { label: 'Assets', to: '/assets/asset-list', permission: P.asset.view },
      { label: 'Asset Batches', to: '/assets/asset-batches', permission: P.assetBatch.view },
      { label: 'Request and Allocation', to: '/assets/request-allocation', permission: [P.myAsset.view, P.assetRequest.view, P.returnRequest.view] },
      { label: 'Asset History', to: '/assets/asset-history', permission: P.assetHistory.view },
    ],
  },
  {
    label: 'Payroll',
    icon: Wallet,
    children: [
      { label: 'Dashboard', to: '/payroll/dashboard' },
      { label: 'Payslips', to: '/payroll/view-payslip' },
      { label: 'Loans & Salary Advances', to: '/payroll/view-loan' },
      { label: 'Encashments & Reimbursements', to: '/payroll/view-reimbursement' },
      { label: 'Contracts', to: '/payroll/view-contract', match: ['/payroll/create-contract', '/payroll/update-contract'], permission: P.contract.view },
      { label: 'Income Tax', to: '/payroll/filing-status-view' },
      { label: 'Component Report', to: '/payroll/component-report' },
      { label: 'Configuration', to: '/payroll/payroll-settings-view' },
    ],
  },
  {
    label: 'Recruitment',
    icon: Smartphone,
    children: [
      { label: 'Dashboard', to: '/recruitment/dashboard', permission: P.recruitmentDashboard.view },
      { label: 'Recruitment Pipeline', to: '/recruitment/pipeline', permission: P.recruitmentPipeline.view },
      { label: 'Candidates', to: '/recruitment/candidates', permission: P.candidate.view },
      { label: 'Interviews', to: '/recruitment/interviews', permission: P.interview.view },
      { label: 'Open Jobs', to: '/recruitment/open-jobs', permission: P.openJob.view },
      { label: 'Recruitments', to: '/recruitment/recruitments', permission: P.recruitment.view },
      // The public careers page: it opens outside the app shell (no login needed), so this is a link out, not a page of this module.
      { label: 'Career', to: '/careers', permission: P.openRecruitment.view },
      { label: 'Skill Zone', to: '/recruitment/skill-zone', permission: P.skillZone.view },
      { label: 'Configuration', to: '/recruitment/configuration', permission: P.recruitmentConfig.view },
    ],
  },
  { label: 'Onboarding', icon: Rocket },
  { label: 'Offboarding', icon: LogOut },
  { label: 'Surveys', icon: ClipboardList },
  { label: 'Performance', icon: TrendingUp },
  {
    label: 'Project',
    icon: Building2,
    children: [
      { label: 'Dashboard', to: '/project/dashboard', permission: P.projectDashboard.view },
      { label: 'Projects', to: '/project/projects', permission: P.project.view },
      { label: 'Tasks', to: '/project/tasks', permission: P.task.view },
      { label: 'Board', to: '/project/board', permission: P.task.view },
      { label: 'Milestones', to: '/project/milestones', permission: P.milestone.view },
      { label: 'Timesheets', to: '/project/timesheets', permission: P.timesheet.view },
    ],
  },
  { label: 'Tickets', icon: Headset },
  { label: 'Reports', icon: FileText },
];

/** The navigation the user may see: submodules they lack permission for are dropped, and so are emptied modules. */
export const visibleNavigation = (can: (req: PermissionReq) => boolean): NavItem[] => NAVIGATION
  .map((navItem) => (navItem.children ? { ...navItem, children: navItem.children.filter((navChild) => !navChild.permission || can(navChild.permission)) } : navItem))
  .filter((navItem) => !navItem.children || navItem.children.length > 0);

/** True when `path` is this submodule's page (or one of its `match` prefixes). */
export const isChildActive = (navChild: NavChild, path: string) => [navChild.to, ...(navChild.match ?? [])].some((part) => path === part || path.startsWith(part + '/'));
/** True when `path` belongs to this module. */
export const isModuleActive = (navItem: NavItem, path: string) => (navItem.to ? path.startsWith(navItem.to) : !!navItem.children?.some((navChild) => isChildActive(navChild, path)));
/** The module (with submodules) the user is in, e.g. Employee on /employee/employee-view. */
export const moduleForPath = (path: string, nav: NavItem[] = NAVIGATION) => nav.find((navItem) => navItem.children && isModuleActive(navItem, path));
