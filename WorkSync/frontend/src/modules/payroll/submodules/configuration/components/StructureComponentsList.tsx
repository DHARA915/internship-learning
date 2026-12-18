import { Badge } from '@/components/ui/badge';
import { KIND_LABEL, KIND_TONE } from '../constants/salaryComponent.options';
import { describeValue } from '../../../shared/payroll.format';
import type { SalaryStructureLine } from '../types/salaryStructure.types';


/** The components of a structure with their rule ("40% of basic", "300.00"): what the payslip applies to each contract's CTC. */
export function StructureComponentsList({ lines }: { lines: SalaryStructureLine[] }) {
  if (!lines.length) return <p className="text-sm text-text-soft">No components: pay is the basic and the Special Allowance only.</p>;
  return (
    <section aria-label="Components" className="rounded-md border border-border">
      <h3 className="border-b border-border bg-muted px-3 py-2 text-sm font-semibold">Components ({lines.length})</h3>
      <ul className="divide-y divide-border">
        {lines.map((line) => (
          <li key={line.component_id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 text-sm">
            <span className="flex items-center gap-2 font-medium">
              {line.name}
              {!line.component_active && <Badge tone="neutral" size="xs">Archived</Badge>}
            </span>
            <span className="flex items-center gap-3">
              <Badge tone={KIND_TONE[line.kind]} size="xs">{KIND_LABEL[line.kind]}</Badge>
              <span className="w-32 text-text-soft">{describeValue(line.calc_type, line.value)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
