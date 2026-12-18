import { cn } from '@/lib/cn';
import { formatMoney } from './payroll.format';
import type { CtcBreakup, CtcBreakupLine } from '../submodules/configuration/types/salaryStructure.types';

const Row = ({ label, hint, amount, strong }: { label: string; hint?: string; amount: number; strong?: boolean }) => (
  <div className={cn('flex items-baseline justify-between gap-3 px-3 py-1.5 text-sm', strong && 'bg-muted font-semibold')}>
    <span>{label}{hint && <span className="ml-2 text-xs font-normal text-text-soft">{hint}</span>}</span>
    <span className="tabular-nums">{formatMoney(amount)}</span>
  </div>
);
const Group = ({ title, lines }: { title: string; lines: CtcBreakupLine[] }) => (lines.length === 0 ? null : (
  <div className="border-t border-border">
    <p className="px-3 pt-2 text-xs font-semibold uppercase text-text-soft">{title}</p>
    {lines.map((line) => <Row key={`${line.source}-${line.name}`} label={line.name} hint={line.rule_text} amount={line.amount} />)}
  </div>
));

interface BreakupPanelProps { breakup: CtcBreakup | undefined; loading?: boolean; className?: string }

/**
 * The monthly CTC split into what the employee is paid (basic, allowances, Special Allowance), what the company adds inside the CTC (employer contributions)
 * and what is taken from the employee. It shows what the server worked out, so the form, the contract and the payslip always agree.
 */
export function BreakupPanel({ breakup, loading, className }: BreakupPanelProps) {
  if (!breakup) return <p className={cn('text-sm text-text-soft', className)}>{loading ? 'Working out the split…' : 'Enter the annual CTC to see the monthly split.'}</p>;
  const lines = (kind: CtcBreakupLine['kind']) => breakup.lines.filter((line) => line.kind === kind);
  return (
    <section aria-label="Monthly CTC split" className={cn('overflow-hidden rounded-md border border-border', className)}>
      <Row label="Monthly CTC" hint="annual ÷ 12" amount={breakup.monthly_ctc} strong />
      <Group title="Paid to the employee" lines={lines('earning')} />
      <Row label="Gross pay (fixed part)" amount={breakup.gross} strong />
      <Group title="Employer contributions (part of CTC, not paid out)" lines={lines('employer')} />
      <Group title="Taken from the employee" lines={lines('deduction')} />
      <Row label="Net pay before loss of pay and overtime" amount={Math.round((breakup.gross - breakup.deductions) * 100) / 100} strong />
      {breakup.problem
        ? <p role="alert" className="border-t border-border bg-danger/10 px-3 py-2 text-sm text-danger">{breakup.problem}</p>
        : <p className="border-t border-border px-3 py-2 text-xs text-text-soft">Check: gross {formatMoney(breakup.gross)} + employer contributions {formatMoney(breakup.employer_contributions)} = monthly CTC {formatMoney(breakup.monthly_ctc)}.</p>}
    </section>
  );
}
