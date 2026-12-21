import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { accessService } from '../access/access.service.js';
import { attendanceDashboardService } from '../attendance/attendance.dashboard.service.js';
import { leaveDashboardService } from '../leave/leave.dashboard.service.js';
import { assetDashboardService } from '../asset/asset.dashboard.service.js';
import { payrollDashboardService } from '../payroll/payroll.dashboard.service.js';
import { recruitmentDashboardService } from '../recruitment/recruitment.dashboard.service.js';
import { projectDashboardService } from '../project/project.dashboard.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

export interface ModuleCard { key: string; label: string; value: string; hint: string; to: string }

const money = (value: number) => `$${Math.round(value).toLocaleString('en-US')}`;
const hours = (minutes: number) => `${Math.round(minutes / 60)}h`;

/**
 * One headline card per module the viewer may open on this main Dashboard, reusing that module's own Dashboard service (the exact
 * numbers its own Dashboard page shows, so the two never disagree) rather than re-deriving anything. `view` is the main dashboard's
 * own own/team/company view; each module clamps it to its own rules the same way its own Dashboard tab does (a plain employee always
 * gets "own", Payroll has no team view for a manager — they just see their own pay again, Recruitment has no own/team split at all so
 * it only ever shows in the company view, and a Super Admin or an "all"-scope viewer gets the company numbers from every module
 * regardless of what is requested here, exactly as their own module Dashboards already behave).
 */
export async function moduleCards(access: ResolvedAccess, view: 'company' | 'team' | 'personal'): Promise<ModuleCard[]> {
  const can = (key: string) => accessService.can(access, key);
  const ownOrTeam = view === 'personal' ? 'own' : 'team';

  const [attendance, leave, assets, payroll, recruitment, project] = await Promise.all([
    can(keys.attendanceDashboard.view) ? attendanceDashboardService.get(access, { view: ownOrTeam }) : null,
    can(keys.leaveDashboard.view) ? leaveDashboardService.get(access, { view: ownOrTeam }) : null,
    can(keys.assetDashboard.view) ? assetDashboardService.get(access, { view: ownOrTeam }) : null,
    can(keys.payrollDashboard.view) ? payrollDashboardService.get(access, { view: view === 'company' ? 'company' : 'own' }) : null,
    view === 'company' && can(keys.recruitmentDashboard.view) ? recruitmentDashboardService.get(access) : null,
    can(keys.projectDashboard.view) ? projectDashboardService.get(access, { view: ownOrTeam }) : null,
  ]);

  const cards: (ModuleCard | null)[] = [
    attendance && (attendance.view === 'own'
      ? { key: 'attendance', label: 'Hours This Month', value: hours(attendance.month.worked_minutes), hint: `${attendance.month.late_days} late day(s)`, to: '/attendance/dashboard' }
      : {
          key: 'attendance', label: 'Present Today', value: `${attendance.today.present}/${attendance.today.headcount}`,
          hint: `${attendance.today.late} late · ${attendance.pending.attendance_requests + attendance.pending.overtime_requests} waiting`, to: '/attendance/dashboard',
        }),
    leave && (leave.view === 'own'
      ? { key: 'leave', label: 'Leave Balance', value: String(leave.balances.reduce((sum, balance) => sum + balance.available_days, 0)), hint: 'days available', to: '/leave/dashboard' }
      : { key: 'leave', label: 'On Leave Today', value: String(leave.on_leave_today.count), hint: `${leave.waiting_requests} request(s) waiting`, to: '/leave/dashboard' }),
    assets && (assets.view === 'own'
      ? { key: 'assets', label: 'My Assets', value: String(assets.holding.units), hint: 'currently held', to: '/assets/dashboard' }
      : { key: 'assets', label: 'Asset Requests', value: String(assets.waiting_requests ?? 0), hint: 'waiting for a decision', to: '/assets/dashboard' }),
    payroll && (payroll.view === 'own'
      ? {
          key: 'payroll', label: 'Latest Payslip', value: payroll.own?.latest ? money(payroll.own.latest.net) : '—',
          hint: payroll.own?.latest ? `For ${payroll.own.latest.period_start.slice(0, 7)}` : 'No payslip yet', to: '/payroll/dashboard',
        }
      : {
          key: 'payroll', label: 'Net Pay This Month', value: payroll.company ? money(payroll.company.totals.net) : '—',
          hint: payroll.company ? `${payroll.company.totals.payslips} payslip(s) · ${payroll.company.month}` : '', to: '/payroll/dashboard',
        }),
    recruitment && { key: 'recruitment', label: 'Open Jobs', value: String(recruitment.open_jobs.open), hint: `${recruitment.applications.this_month} application(s) this month`, to: '/recruitment/dashboard' },
    project && (project.view === 'own'
      ? { key: 'project', label: 'My Tasks', value: String(project.tasks.total), hint: `${project.overdue_tasks} overdue`, to: '/project/dashboard' }
      : { key: 'project', label: 'Active Projects', value: String(project.projects.active), hint: `${project.overdue_tasks} overdue task(s)`, to: '/project/dashboard' }),
  ];
  return cards.filter((card): card is ModuleCard => !!card);
}
