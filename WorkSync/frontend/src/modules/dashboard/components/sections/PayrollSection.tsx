import { ChartCard, chartColor, HorizontalBarChart, ListCard, SeriesChart } from '@/components/common/dashboard';
import { formatDate } from '@/utils/date';
import type { MainDashboard } from '../../types/mainDashboard.types';
import { byMonth, chartMoney, monthLabel, wholeMoney } from '../../utils/dashboardFormat';
import { ListRow } from '../ListRow';
import { Panel, PanelRow, Section } from '../Section';

type Payroll = NonNullable<MainDashboard['payroll']>;
type Company = NonNullable<Payroll['company']>;

const payByMonth = (rows: Company['year']['by_month'], scale: (amount: number) => number) =>
  byMonth(rows.map((row) => ({ month: row.month, gross: scale(row.gross), net: scale(row.net) })), { gross: 0, net: 0 });

function CompanyPanels({ company }: { company: Company }) {
  const monthly = chartMoney(company.year.by_month.map((row) => row.gross));
  const departments = chartMoney(company.by_department.map((department) => department.net));
  return (
    <PanelRow>
      <Panel wide>
        <ChartCard title="Payroll by Month" subtitle={`Gross and net · ${company.year.year}${monthly.note}`}>
          <SeriesChart data={payByMonth(company.year.by_month, monthly.scale)} xKey="month" series={[{ key: 'gross', label: 'Gross', color: chartColor(2) }, { key: 'net', label: 'Net', color: chartColor(3) }]} emptyText="No payslip this year yet" />
        </ChartCard>
      </Panel>
      <Panel>
        <ChartCard title="Net Pay by Department" subtitle={`${monthLabel(company.month)}${departments.note}`}>
          <HorizontalBarChart data={company.by_department.map((department) => ({ name: department.name, value: departments.scale(department.net) }))} labelWidth={130} emptyText="No payslip for this month yet" />
        </ChartCard>
      </Panel>
      {company.contracts && (
        <Panel>
          <ListCard title="Contracts Ending Soon" subtitle="Active, within 60 days" count={company.contracts.ending_soon.length} to="/payroll/view-contract" isEmpty={!company.contracts.ending_soon.length} empty="No active contract ends in the next 60 days">
            {company.contracts.ending_soon.map((contract) => <ListRow key={contract.id} title={contract.employee_name} detail={contract.name} right={formatDate(contract.end_date)} />)}
          </ListCard>
        </Panel>
      )}
    </PanelRow>
  );
}

function OwnPanels({ own }: { own: NonNullable<Payroll['own']> }) {
  const monthly = chartMoney(own.year.by_month.map((row) => row.net));
  return (
    <PanelRow>
      <Panel wide>
        <ChartCard title="My Net Pay by Month" subtitle={`${own.year.year}${monthly.note}`}>
          <SeriesChart data={payByMonth(own.year.by_month, monthly.scale)} xKey="month" series={[{ key: 'net', label: 'Net Pay', color: chartColor(3) }]} emptyText="No payslip this year yet" />
        </ChartCard>
      </Panel>
      <Panel>
        <ListCard title="Recent Payslips" subtitle="Net pay, newest first" to="/payroll/view-payslip" isEmpty={!own.recent.length} empty="No payslip has been confirmed for you yet">
          {own.recent.map((payslip) => <ListRow key={payslip.id} title={monthLabel(payslip.period_start)} right={wholeMoney(payslip.net)} to={`/payroll/payslip/${payslip.id}`} />)}
        </ListCard>
      </Panel>
    </PanelRow>
  );
}

/** The company's payroll (HR), or the viewer's own pay: nobody else sees anyone's salary, a reporting manager included. */
export function PayrollSection({ payroll }: { payroll: Payroll }) {
  return (
    <Section title={payroll.company ? 'Payroll' : 'My Pay'} to="/payroll/dashboard">
      {payroll.company && <CompanyPanels company={payroll.company} />}
      {payroll.own && <OwnPanels own={payroll.own} />}
    </Section>
  );
}
