import type { ReactNode } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { formatDate } from '@/utils/date';
import { formatMoney } from '../../../shared/payroll.format';
import { PAYSLIP_STATUS } from '../constants/payslip.status';
import { dayCount, hoursLabel, hoursShort, monthLabel } from '../utils/payslipMonth';
import type { PayslipDetail, PayslipLine } from '../types/payslip.types';

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-xs text-text-soft">{label}</dt>
    <dd className="mt-0.5 truncate text-sm font-medium text-text-strong">{children || '-'}</dd>
  </div>
);

const Tile = ({ label, value, note }: { label: string; value: ReactNode; note?: string }) => (
  <div className="rounded-xl border border-border px-4 py-3">
    <p className="text-xs text-text-soft">{label}</p>
    <p className="mt-1 text-xl font-semibold tabular-nums text-text-strong">{value}</p>
    {note && <p className="mt-0.5 text-xs text-text-soft">{note}</p>}
  </div>
);

/** One part of the statement (Earnings, Deductions or Employer Contributions): each line with the rule behind its amount, and the total. */
function LineList({ title, lines, total, tone, footnote }: { title: string; lines: PayslipLine[]; total: number; tone: 'success' | 'danger' | 'info'; footnote?: string }) {
  return (
    <section aria-label={title} className="rounded-xl border border-border">
      <h3 className="flex items-center justify-between border-b border-border px-4 py-3 text-sm font-semibold text-text-strong">
        {title}<Badge tone={tone} size="xs">{lines.length} {lines.length === 1 ? 'line' : 'lines'}</Badge>
      </h3>
      <ul className="divide-y divide-border">
        {lines.length === 0 && <li className="px-4 py-3 text-sm text-text-soft">Nothing here this month.</li>}
        {lines.map((line) => (
          <li key={line.id} className="flex items-start justify-between gap-4 px-4 py-2.5">
            <span className="min-w-0"><span className="block text-sm text-text-strong">{line.name}</span><span className="block text-xs text-text-soft">{line.rule_text}</span></span>
            <span className="shrink-0 text-sm tabular-nums">{formatMoney(line.amount)}</span>
          </li>
        ))}
      </ul>
      <p className="flex items-center justify-between border-t border-border bg-muted/50 px-4 py-3 text-sm font-semibold text-text-strong">
        <span>Total {title.toLowerCase()}</span><span className="tabular-nums">{formatMoney(total)}</span>
      </p>
      {footnote && <p className="border-t border-border px-4 py-2 text-xs text-text-soft">{footnote}</p>}
    </section>
  );
}

/** The payslip as a statement (Horilla's payslip view): who and which month, the days the pay is based on, earnings and deductions with their rules, and the net pay. */
export function PayslipDocument({ payslip }: { payslip: PayslipDetail }) {
  const earnings = payslip.lines.filter((line) => line.kind === 'earning');
  const deductions = payslip.lines.filter((line) => line.kind === 'deduction');
  const employer = payslip.lines.filter((line) => line.kind === 'employer');
  const fixedPay = Math.round((payslip.gross - payslip.overtime_amount) * 100) / 100;
  const status = PAYSLIP_STATUS[payslip.status];
  const hourly = payslip.wage_type === 'hourly';
  const lost = [
    !hourly && payslip.not_employed_days > 0 && `${dayCount(payslip.not_employed_days)} outside the contract`,
    payslip.unpaid_leave_days > 0 && `${dayCount(payslip.unpaid_leave_days)} unpaid leave`,
    payslip.absent_days > 0 && `${dayCount(payslip.absent_days)} absent`,
    hourly && payslip.short_minutes > 0 && `${hoursShort(payslip.short_minutes)} short on days worked`,
  ].filter(Boolean).join(' · ');

  return (
    <article aria-label={`Payslip for ${monthLabel(payslip.period_start)}`} className="grid gap-5 rounded-2xl bg-card px-5 py-6 shadow-card sm:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div className="flex items-center gap-3">
          <Avatar size="lg" src={payslip.employee_photo_url} alt={payslip.employee_name} />
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-text-strong">{payslip.employee_name}</h2>
            <p className="text-sm text-text-soft">{[payslip.badge_id, payslip.job_position, payslip.department].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wide text-text-soft">Payslip</p>
          <p className="text-xl font-semibold text-text-strong">{monthLabel(payslip.period_start)}</p>
          <p className="mt-1 flex items-center justify-end gap-2 text-xs text-text-soft">
            {formatDate(payslip.period_start)} to {formatDate(payslip.period_end)}
            <Badge tone={status.tone} size="xs">{status.label}</Badge>
          </p>
        </div>
      </header>

      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Fact label="Contract">{payslip.contract_name}</Fact>
        <Fact label="Salary structure">{payslip.structure_name}</Fact>
        {payslip.monthly_ctc !== null && <Fact label="Monthly CTC">{formatMoney(payslip.monthly_ctc)}</Fact>}
        <Fact label="Paid on">{payslip.paid_on ? formatDate(payslip.paid_on) : null}</Fact>
        <Fact label="Overtime approved">{payslip.overtime_minutes > 0 ? hoursLabel(payslip.overtime_minutes) : null}</Fact>
      </dl>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Days in the month" value={payslip.calendar_days} note={`${payslip.working_days} working days`} />
        {hourly ? (
          <>
            <Tile label="Hours worked" value={hoursShort(payslip.worked_minutes + payslip.paid_leave_minutes)} note={payslip.paid_leave_minutes > 0 ? `${hoursShort(payslip.paid_leave_minutes)} paid leave` : `of ${hoursShort(payslip.expected_minutes)} expected`} />
            <Tile label="Hours lost" value={hoursShort(payslip.lost_minutes)} note={lost || 'No hours lost'} />
          </>
        ) : (
          <>
            <Tile label="Loss of pay days" value={dayCount(payslip.loss_of_pay_days)} note={lost || 'No days lost'} />
            <Tile label="Paid days" value={dayCount(payslip.paid_days)} />
          </>
        )}
        <Tile label="Gross pay" value={formatMoney(payslip.gross)} note={`Basic ${formatMoney(payslip.basic)}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <LineList title="Earnings" lines={earnings} total={payslip.gross} tone="success" />
        <LineList title="Deductions" lines={deductions} total={payslip.deductions + payslip.loss_of_pay_amount} tone="danger" />
      </div>

      {employer.length > 0 && payslip.monthly_ctc !== null && (
        <LineList title="Employer contributions" lines={employer} total={payslip.employer_contributions} tone="info"
          footnote={`Paid by the company inside the CTC, not part of the net pay. Fixed pay ${formatMoney(fixedPay)} + employer contributions ${formatMoney(payslip.employer_contributions)} = monthly CTC ${formatMoney(payslip.monthly_ctc)}.`} />
      )}

      <footer className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-primary/10 px-5 py-4">
        <div>
          <p className="text-xs uppercase tracking-wide text-text-soft">Net pay</p>
          <p className="text-xs text-text-soft">Gross pay − deductions (loss of pay included)</p>
        </div>
        <p className="text-2xl font-bold tabular-nums text-text-strong" aria-label="Net pay">{formatMoney(payslip.net)}</p>
      </footer>
    </article>
  );
}
