import { Badge } from '@/components/ui/badge';
import { describeValue, formatMoney } from '../../../shared/payroll.format';
import type { SalaryComponentCalcType, SalaryComponentKind } from '../types/salaryComponent.types';

export interface PreviewLine { key: string | number; name: string; kind: SalaryComponentKind; calcType: SalaryComponentCalcType; value: number; amount: number; archived?: boolean }

const ROW = 'flex items-center justify-between gap-3 py-1.5 text-sm';

/**
 * A structure worked out on a basic pay: one line per component with its calculation and amount, then Gross pay, Total deductions and what is left
 * before loss of pay. Used under the form (live) and in the details window (from the server), so both read the same.
 */
export function StructurePreview({ basic, lines, totals }: { basic: number; lines: PreviewLine[]; totals: { gross: number; deductions: number; net: number } }) {
  const group = (kind: SalaryComponentKind) => lines.filter((line) => line.kind === kind);
  return (
    <section aria-label="Preview" className="rounded-md border border-border bg-muted/40 px-4 py-3">
      <h3 className="mb-1 text-sm font-semibold">Preview on a basic pay of {formatMoney(basic)}</h3>
      <div className="divide-y divide-border">
        <div className={ROW}><span>Basic pay</span><span className="tabular-nums">{formatMoney(basic)}</span></div>
        {(['allowance', 'deduction'] as const).flatMap((kind) => group(kind).map((line) => (
          <div key={line.key} className={ROW}>
            <span className="flex flex-wrap items-center gap-2">
              {kind === 'deduction' ? '−' : '+'} {line.name}
              <span className="text-xs text-text-soft">{describeValue(line.calcType, line.value)}</span>
              {line.archived && <Badge tone="neutral" size="xs">Archived</Badge>}
            </span>
            <span className="tabular-nums">{formatMoney(line.amount)}</span>
          </div>
        )))}
        <div className={`${ROW} font-semibold`}><span>Gross pay</span><span className="tabular-nums">{formatMoney(totals.gross)}</span></div>
        <div className={`${ROW} font-semibold`}><span>Total deductions</span><span className="tabular-nums">{formatMoney(totals.deductions)}</span></div>
        <div className={`${ROW} font-semibold`}><span>Net before loss of pay</span><span className="tabular-nums">{formatMoney(totals.net)}</span></div>
      </div>
    </section>
  );
}
