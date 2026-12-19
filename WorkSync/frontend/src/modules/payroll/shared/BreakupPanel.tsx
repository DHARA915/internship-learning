import { cn } from '@/lib/cn';
import { formatMoney } from './payroll.format';
import type { CtcBreakup, CtcBreakupLine, EmployerLine } from '../submodules/configuration/types/salaryStructure.types';

const Row = ({ label, hint, amount, strong }: { label: string; hint?: string; amount: number; strong?: boolean }) => (
  <div className={cn('flex items-baseline justify-between gap-3 px-3 py-1.5 text-sm', strong && 'bg-muted font-semibold')}>
    <span>{label}{hint && <span className="ml-2 text-xs font-normal text-text-soft">{hint}</span>}</span>
    <span className="tabular-nums">{formatMoney(amount)}</span>
  </div>
);
const Group = ({ title, lines }: { title: string; lines: (CtcBreakupLine | EmployerLine)[] }) => (lines.length === 0 ? null : (
  <div className="border-t border-border">
    <p className="px-3 pt-2 text-xs font-semibold uppercase text-text-soft">{title}</p>
    {lines.map((line) => <Row key={line.name} label={line.name} hint={line.rule_text} amount={line.amount} />)}
  </div>
));

interface BreakupPanelProps { breakup: CtcBreakup | undefined; loading?: boolean; className?: string }

/**
 * The pay worked out from the yearly basic salary: what the employee is paid (basic, allowances) and the gross, what the company pays on top (only when the contract counts employer PF and gratuity),
 * the CTC and the annualised CTC (monthly CTC × 12, a rate), the contract total for a contract with an end date, what is taken from the employee, and take-home.
 * It shows what the server worked out, so the form, the contract and the payslip always agree.
 */
export function BreakupPanel({ breakup, loading, className }: BreakupPanelProps) {
  if (!breakup) return <p className={cn('text-sm text-text-soft', className)}>{loading ? 'Working out the pay…' : 'Enter the yearly basic salary to see the monthly pay.'}</p>;
  const lines = (kind: CtcBreakupLine['kind']) => breakup.lines.filter((line) => line.kind === kind);
  return (
    <section aria-label="Monthly pay" className={cn('overflow-hidden rounded-md border border-border', className)}>
      <Group title="Paid to the employee" lines={lines('earning')} />
      <Row label="Gross pay" hint="basic + allowances" amount={breakup.gross} strong />
      <Group title="Paid by the company" lines={breakup.employer_lines} />
      <Row label="CTC" hint="per month" amount={breakup.monthly_ctc} strong />
      <Row label="Annualised CTC" hint="monthly CTC × 12" amount={breakup.annual_ctc} />
      {breakup.contract_total !== null && breakup.contract_months !== null && (
        <Row label="Contract total" hint={`monthly CTC × ${breakup.contract_months} ${breakup.contract_months === 1 ? 'month' : 'months'}`} amount={breakup.contract_total} />
      )}
      <Group title="Taken from the employee" lines={lines('deduction')} />
      <Row label="Net pay (take-home)" hint="before loss of pay and overtime" amount={breakup.net} strong />
      {breakup.problem && <p role="alert" className="border-t border-border bg-danger/10 px-3 py-2 text-sm text-danger">{breakup.problem}</p>}
      {breakup.warning && <p role="status" className="border-t border-border bg-warning/10 px-3 py-2 text-xs text-warning">{breakup.warning}</p>}
      <p className="border-t border-border px-3 py-2 text-xs text-text-soft">Income tax is not included.</p>
    </section>
  );
}
