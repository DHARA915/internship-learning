import type { LucideIcon } from 'lucide-react';
import {
  LayoutGrid, Users, CircleCheckBig, CircleX, Wallet, Smartphone, Rocket, LogOut, ClipboardList, TrendingUp, Building2, Monitor, Headset, FileText,
} from 'lucide-react';

export interface NavChild { label: string; to: string; /** extra URL prefixes that keep this item highlighted */ match?: string[] }
export interface NavItem { label: string; icon: LucideIcon; to?: string; children?: NavChild[] }

/** Sidebar: modules and their submenus (shown in a flyout on hover, as in Horilla). */
export const NAVIGATION: NavItem[] = [
  { label: 'Dashboard', icon: LayoutGrid, to: '/dashboard' },
  {
    label: 'Employee',
    icon: Users,
    children: [
      { label: 'Dashboard', to: '/employee/dashboard' },
      { label: 'Employees', to: '/employee/employee-view', match: ['/employee/employee-view-new', '/employee/employee-view-update'] },
      { label: 'Organization Chart', to: '/employee/organisation-chart' },
      { label: 'Requests', to: '/employee/requests' },
      { label: 'Work Schedules', to: '/employee/work-schedules' },
      { label: 'Policies & Discipline', to: '/employee/policies-discipline' },
      { label: 'Configuration', to: '/employee/employee-settings-view' },
    ],
  },
  { label: 'Attendance', icon: CircleCheckBig },
  { label: 'Leave', icon: CircleX },
  {
    label: 'Payroll',
    icon: Wallet,
    children: [
      { label: 'Dashboard', to: '/payroll/dashboard' },
      { label: 'Payslips', to: '/payroll/view-payslip' },
      { label: 'Loans & Salary Advances', to: '/payroll/view-loan' },
      { label: 'Encashments & Reimbursements', to: '/payroll/view-reimbursement' },
      { label: 'Contracts', to: '/payroll/view-contract', match: ['/payroll/create-contract', '/payroll/update-contract'] },
      { label: 'Income Tax', to: '/payroll/filing-status-view' },
      { label: 'Component Report', to: '/payroll/component-report' },
      { label: 'Configuration', to: '/payroll/payroll-settings-view' },
    ],
  },
  { label: 'Recruitment', icon: Smartphone },
  { label: 'Onboarding', icon: Rocket },
  { label: 'Offboarding', icon: LogOut },
  { label: 'Surveys', icon: ClipboardList },
  { label: 'Performance', icon: TrendingUp },
  { label: 'Project', icon: Building2 },
  { label: 'Assets', icon: Monitor },
  { label: 'Tickets', icon: Headset },
  { label: 'Reports', icon: FileText },
];

/** True when `path` is this submodule's page (or one of its `match` prefixes). */
export const isChildActive = (c: NavChild, path: string) => [c.to, ...(c.match ?? [])].some((p) => path === p || path.startsWith(p + '/'));
/** True when `path` belongs to this module. */
export const isModuleActive = (n: NavItem, path: string) => (n.to ? path.startsWith(n.to) : !!n.children?.some((c) => isChildActive(c, path)));
/** The module (with submodules) the user is in, e.g. Employee on /employee/employee-view. */
export const moduleForPath = (path: string) => NAVIGATION.find((n) => n.children && isModuleActive(n, path));
