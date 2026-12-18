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
 * The monthly pay worked out from the yearly basic salary: the basic, the allowances added to it, the deductions taken off, and the yearly CTC (gross × 12) for information.
 * It shows what the server worked out, so the form, the contract and the payslip always agree.
 */
export function BreakupPanel({ breakup, loading, className }: BreakupPanelProps) {
  if (!breakup) return <p className={cn('text-sm text-text-soft', className)}>{loading ? 'Working out the pay…' : 'Enter the yearly basic salary to see the monthly pay.'}</p>;
  const lines = (kind: CtcBreakupLine['kind']) => breakup.lines.filter((line) => line.kind === kind);
  return (
    <section aria-label="Monthly pay" className={cn('overflow-hidden rounded-md border border-border', className)}>
      <Group title="Paid to the employee" lines={lines('earning')} />
      <Row label="Gross pay" hint="basic + allowances" amount={breakup.gross} strong />
      <Group title="Taken from the employee" lines={lines('deduction')} />
      <Row label="Net pay before loss of pay and overtime" amount={Math.round((breakup.gross - breakup.deductions) * 100) / 100} strong />
      <p className="border-t border-border px-3 py-2 text-xs text-text-soft">Yearly CTC for information: gross × 12 = {formatMoney(breakup.annual_ctc)}.</p>
    </section>
  );
}
