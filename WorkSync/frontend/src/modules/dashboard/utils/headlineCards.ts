import { Building2, CircleCheckBig, CircleX, FileClock, ListChecks, type LucideIcon, Monitor, Smartphone, Users, Wallet } from 'lucide-react';
import type { StatTone } from '@/components/common/dashboard';
import type { MainDashboard } from '../types/mainDashboard.types';
import { waitingRequests } from './dashboardData';
import { monthLabel, plural, wholeMoney } from './dashboardFormat';

export interface HeadlineCard { key: string; label: string; value: string | number; hint: string; icon: LucideIcon; tone: StatTone; to?: string }

/** The number cards on top: one per module the viewer may open, each worded for what that module shows this viewer (their own numbers, or the team's / company's). */
export function headlineCards(data: MainDashboard): HeadlineCard[] {
  const { view, employee, attendance, leave, assets, payroll, recruitment, project } = data;
  const waiting = waitingRequests(data).reduce((sum, row) => sum + row.count, 0);
  const cards: (HeadlineCard | false | null | undefined)[] = [
    view !== 'personal' && {
      key: 'employees', label: view === 'company' ? 'Total Employees' : 'Team Members', value: employee.total_employees ?? 0, icon: Users, tone: 'blue', to: '/employee/employee-view',
      hint: view === 'company' ? `${employee.new_employees?.total ?? 0} joined in 30 days` : 'Including you',
    },
    attendance && (attendance.view === 'own'
      ? { key: 'attendance', label: 'Hours This Month', value: `${Math.round(attendance.month.worked_minutes / 60)}h`, hint: plural(attendance.month.late_days, 'late day'), icon: CircleCheckBig, tone: 'green', to: '/attendance/dashboard' }
      : { key: 'attendance', label: 'Present Today', value: `${attendance.today.present} / ${attendance.today.headcount}`, hint: `${attendance.today.late} late · ${attendance.today.not_checked_in} not checked in`, icon: CircleCheckBig, tone: 'green', to: '/attendance/dashboard' }),
    leave && (leave.view === 'own'
      ? { key: 'leave', label: 'Leave Balance', value: leave.balances.reduce((sum, balance) => sum + balance.available_days, 0), hint: `Days available · ${leave.year.days_taken} taken`, icon: CircleX, tone: 'red', to: '/leave/dashboard' }
      : { key: 'leave', label: 'On Leave Today', value: leave.on_leave_today.count, hint: `${leave.starting_this_week} starting this week`, icon: CircleX, tone: 'red', to: '/leave/dashboard' }),
    { key: 'waiting', label: view === 'personal' ? 'My Requests Waiting' : 'Waiting for a Decision', value: waiting, hint: view === 'personal' ? 'Not decided yet' : 'Requests in every module', icon: FileClock, tone: 'purple' },
    assets && (assets.stock
      ? { key: 'assets', label: 'Assets in Use', value: `${assets.stock.allocated} / ${assets.stock.total}`, hint: `${assets.stock.available} available`, icon: Monitor, tone: 'blue', to: '/assets/dashboard' }
      : { key: 'assets', label: assets.view === 'own' ? 'My Assets' : 'Team Assets', value: assets.holding.units, hint: assets.view === 'own' ? 'With you now' : `Held by ${plural(assets.holding.people, 'person', 'people')}`, icon: Monitor, tone: 'blue', to: '/assets/dashboard' }),
    payroll && (payroll.company
      ? { key: 'payroll', label: 'Net Pay', value: wholeMoney(payroll.company.totals.net), hint: `${plural(payroll.company.totals.payslips, 'payslip')} · ${monthLabel(payroll.company.month)}`, icon: Wallet, tone: 'amber', to: '/payroll/dashboard' }
      : { key: 'payroll', label: 'My Latest Payslip', value: payroll.own?.latest ? wholeMoney(payroll.own.latest.net) : '—', hint: payroll.own?.latest ? monthLabel(payroll.own.latest.period_start) : 'No payslip yet', icon: Wallet, tone: 'amber', to: '/payroll/dashboard' }),
    recruitment && { key: 'recruitment', label: 'Open Jobs', value: recruitment.open_jobs.open, hint: `${plural(recruitment.applications.this_month, 'application')} this month`, icon: Smartphone, tone: 'purple', to: '/recruitment/dashboard' },
    project && project.view !== 'own' && { key: 'project', label: 'Active Projects', value: project.projects.active, hint: view === 'company' ? plural(project.overdue_tasks, 'overdue task') : `${project.projects.total} in total`, icon: Building2, tone: 'blue', to: '/project/dashboard' },
    project && view !== 'company' && { key: 'tasks', label: project.view === 'own' ? 'My Tasks' : 'Project Tasks', value: project.tasks.total, hint: `${project.tasks.done} done · ${project.overdue_tasks} overdue`, icon: ListChecks, tone: 'green', to: '/project/dashboard' },
  ];
  return cards.filter((card): card is HeadlineCard => !!card);
}
