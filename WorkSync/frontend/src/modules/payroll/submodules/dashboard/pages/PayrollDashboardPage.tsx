import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Banknote, CalendarClock, FileClock, FileText, Receipt, Users, Wallet } from 'lucide-react';
import { LIVE_TOPICS } from '@/constants/liveTopics';
import { useLiveRefresh } from '@/hooks/common/useLiveRefresh';
import { useDocumentTitle } from '@/hooks/common/useDocumentTitle';
import { queryKeys } from '@/hooks/queries/queryKeys';
import { usePayrollDashboard } from '@/hooks/queries/payroll/usePayrollDashboard';
import { PERMISSIONS as P, usePermission } from '@/hooks/auth/usePermission';
import { paths } from '@/routes/paths';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ChartCard, chartColor, DashboardHeader, DonutChart, HorizontalBarChart, ListCard, SeriesChart, StatCard } from '@/components/common/dashboard';
import { EmptyState } from '@/components/common/EmptyState';
import { FormField } from '@/components/common/form-field';
import { formatDate } from '@/utils/date';
import { formatMoney } from '../../../shared/payroll.format';
import { PAYSLIP_STATUS } from '../../payslips/constants/payslip.status';
import { finishedMonths, monthLabel } from '../../payslips/utils/payslipMonth';
import type { CompanyPayroll, OwnPayroll, PayrollDashboardView } from '../types/dashboard.types';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TAB_LABEL: Record<PayrollDashboardView, string> = { own: 'My Pay', company: 'Company Payroll' };
const MONTH_OPTIONS = finishedMonths(12);
/** Pay amounts are longer than the counts the common chart leaves room for: more room on the left, and a longer number is never cut off. */
const AMOUNT_ROOM = 'md:pl-3 [&_.recharts-surface]:overflow-visible';
const byMonth = (rows: { month: number; net: number; gross: number }[]) => MONTHS.map((month, index) => ({ month, net: rows.find((row) => row.month === index + 1)?.net ?? 0, gross: rows.find((row) => row.month === index + 1)?.gross ?? 0 }));

/** My pay: the latest payslip, the year so far and my recent payslips (only confirmed and paid ones, as everywhere an employee sees pay). */
function OwnView({ own }: { own: OwnPayroll }) {
  const months = useMemo(() => byMonth(own.year.by_month), [own]);
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Latest Net Pay" value={own.latest ? formatMoney(own.latest.net) : '-'} icon={Wallet} tone="green" hint={own.latest ? monthLabel(own.latest.period_start) : 'No payslip yet'} to={own.latest ? paths.payroll.payslip(own.latest.id) : undefined} />
        <StatCard label="Net This Year" value={formatMoney(own.year.net)} icon={Banknote} tone="blue" hint={`${own.year.year}`} />
        <StatCard label="Gross This Year" value={formatMoney(own.year.gross)} icon={Receipt} tone="purple" hint={`${formatMoney(own.year.deductions)} taken off`} />
        <StatCard label="Payslips This Year" value={own.year.payslips} icon={FileText} tone="amber" hint="Confirmed and paid" to={paths.payroll.payslips()} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ChartCard title="My net pay by month" subtitle={`${own.year.year}`}>
            <div className={AMOUNT_ROOM}>
              <SeriesChart data={months} xKey="month" type="bar" series={[{ key: 'net', label: 'Net pay', color: chartColor(3) }]} emptyText="No payslip this year yet" />
            </div>
          </ChartCard>
        </div>
        <ListCard title="My Contract" subtitle="The one that pays you now" isEmpty={!own.contract} empty="You have no contract yet">
          {own.contract && (
            <li className="px-5 py-3 text-sm">
              <p className="font-medium text-foreground">{own.contract.name}</p>
              <p className="mt-0.5 text-xs text-text-soft">{formatDate(own.contract.start_date)} to {own.contract.end_date ? formatDate(own.contract.end_date) : 'no end date'} · {own.contract.wage_type === 'monthly' ? 'Monthly' : 'Hourly'}</p>
            </li>
          )}
        </ListCard>
      </div>
      <div className="mt-4">
        <ListCard title="Recent Payslips" subtitle="Newest first" to={paths.payroll.payslips()} isEmpty={own.recent.length === 0} empty="No payslip has been confirmed for you yet">
          {own.recent.map((payslip) => (
            <li key={payslip.id}>
              <Link to={paths.payroll.payslip(payslip.id)} className="flex items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-muted/50">
                <span className="font-medium text-foreground">{monthLabel(payslip.period_start)}</span>
                <span className="flex items-center gap-3"><span className="tabular-nums">{formatMoney(payslip.net)}</span><Badge tone={PAYSLIP_STATUS[payslip.status].tone} size="xs">{PAYSLIP_STATUS[payslip.status].label}</Badge></span>
              </Link>
            </li>
          ))}
        </ListCard>
      </div>
    </>
  );
}

/** The company's payroll for one finished month, and what still has to be done (payslips to make, drafts to confirm, contracts ending). */
function CompanyView({ company, mayGenerate }: { company: CompanyPayroll; mayGenerate: boolean }) {
  const months = useMemo(() => byMonth(company.year.by_month), [company]);
  const statuses = useMemo(() => (['draft', 'confirmed', 'paid'] as const).map((status) => ({ name: PAYSLIP_STATUS[status].label, value: company.by_status[status] })), [company]);
  const departments = useMemo(() => company.by_department.map((department) => ({ name: department.name, value: Math.round(department.net) })), [company]);
  const { totals, to_generate: toGenerate, contracts } = company;
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Net Pay" value={formatMoney(totals.net)} icon={Wallet} tone="green" hint={`Gross ${formatMoney(totals.gross)}`} />
        <StatCard label="Payslips" value={totals.payslips} icon={FileText} tone="blue" hint={`${company.by_status.draft} draft · ${company.by_status.confirmed} confirmed · ${company.by_status.paid} paid`} to={paths.payroll.payslips()} />
        <StatCard label="Still To Make" value={toGenerate.count} icon={FileClock} tone={toGenerate.count ? 'amber' : 'green'} hint={toGenerate.count ? 'Have a contract, no payslip yet' : 'Everyone has a payslip'} to={mayGenerate ? paths.payroll.generatePayslips() : undefined} />
        {contracts && <StatCard label="Active Contracts" value={contracts.active} icon={Users} tone="purple" hint={`${contracts.draft} draft · ${contracts.ending_soon.length} ending soon`} to={paths.payroll.contracts()} />}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <ChartCard title="Payroll by month" subtitle={`Gross and net · ${company.year.year}`}>
            <div className={AMOUNT_ROOM}>
              <SeriesChart data={months} xKey="month" type="bar" series={[{ key: 'gross', label: 'Gross', color: chartColor(2) }, { key: 'net', label: 'Net', color: chartColor(3) }]} emptyText="No payslip this year yet" />
            </div>
          </ChartCard>
        </div>
        <ChartCard title="Payslip status" subtitle={monthLabel(company.month)}>
          <DonutChart data={statuses} totalLabel="Payslips" emptyText="No payslip for this month yet" />
        </ChartCard>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <ChartCard title="Net pay by department" subtitle={monthLabel(company.month)}>
          <HorizontalBarChart data={departments} labelWidth={110} emptyText="No payslip for this month yet" />
        </ChartCard>
        <ListCard title="Still To Make" subtitle={`Contract for ${monthLabel(company.month)}, no payslip`} count={toGenerate.count} to={mayGenerate ? paths.payroll.generatePayslips() : undefined} isEmpty={toGenerate.people.length === 0} empty="Every employee with a contract has a payslip">
          {toGenerate.people.map((person) => <li key={person.id} className="px-5 py-3 text-sm"><span className="font-medium text-foreground">{person.name}</span>{person.badge_id && <span className="ml-2 text-xs text-text-soft">{person.badge_id}</span>}</li>)}
        </ListCard>
        {contracts && (
          <ListCard title="Contracts Ending Soon" subtitle="Active, within 60 days" count={contracts.ending_soon.length} to={paths.payroll.contracts()} isEmpty={contracts.ending_soon.length === 0} empty="No active contract ends in the next 60 days">
            {contracts.ending_soon.map((contract) => (
              <li key={contract.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <span className="min-w-0"><span className="block truncate font-medium text-foreground">{contract.employee_name}</span><span className="block truncate text-xs text-text-soft">{contract.name}</span></span>
                <span className="flex shrink-0 items-center gap-1.5 text-xs text-text-soft"><CalendarClock className="size-3.5" />{formatDate(contract.end_date)}</span>
              </li>
            ))}
          </ListCard>
        )}
      </div>
    </>
  );
}

/**
 * /payroll/dashboard: my own pay for everyone (an employee and a reporting manager alike see only their own); HR and the Super Admin also get the company's payroll
 * for a finished month, what still has to be made or confirmed, and the contracts that end soon.
 */
export default function PayrollDashboardPage() {
  useLiveRefresh(LIVE_TOPICS.payroll, queryKeys.payroll.all, true);
  useDocumentTitle('Payroll Dashboard');
  const { scopeOf, employeeId, can } = usePermission();
  const mayCompany = ![null, 'own'].includes(scopeOf(P.payrollDashboard.view));
  const views: PayrollDashboardView[] = [...(mayCompany ? ['company' as const] : []), ...(employeeId !== null ? ['own' as const] : [])];
  const [chosen, setChosen] = useState<PayrollDashboardView>(views[0] ?? 'own');
  const view: PayrollDashboardView = views.includes(chosen) ? chosen : (views[0] ?? 'own');
  const [month, setMonth] = useState('');
  const { data, isPending, isError, error, refetch } = usePayrollDashboard(view, view === 'company' ? month : '');

  if (isError) return <EmptyState title={(error as Error).message}><Button variant="link" onClick={() => void refetch()}>Retry</Button></EmptyState>;
  if (isPending || !data) return <div className="h-64 animate-pulse rounded-xl bg-muted" aria-busy="true" />;

  return (
    <div>
      <DashboardHeader title="Payroll Dashboard" subtitle={`Today ${formatDate(data.today)}`}
        action={data.view === 'company' && data.company ? (
          <FormField type="select" name="month" id="pd-month" aria-label="Month" className="w-[200px]" clearable={false} options={MONTH_OPTIONS} value={month || data.company.month} onChange={(value) => setMonth(value)} />
        ) : undefined} />
      {views.length > 1 && (
        <Tabs value={view} onValueChange={(tabValue) => setChosen(tabValue as PayrollDashboardView)} className="mb-4">
          <TabsList look="sub" aria-label="Dashboard view">{views.map((tabView) => <TabsTrigger key={tabView} value={tabView} look="sub">{TAB_LABEL[tabView]}</TabsTrigger>)}</TabsList>
        </Tabs>
      )}
      {data.view === 'own' && data.own && <OwnView own={data.own} />}
      {data.view === 'company' && data.company && <CompanyView company={data.company} mayGenerate={can(P.payslip.create)} />}
    </div>
  );
}
