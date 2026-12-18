import { ArrowUpRight } from 'lucide-react';
import { paths } from '@/routes/paths';
import { useCurrentContract } from '@/hooks/queries/payroll/useContracts';

const show = (value: number | null | undefined) => (value === null || value === undefined ? '-' : String(value));

/**
 * Work Information → "Salary (from the contract)": read-only values from the employee's current contract,
 * with "Edit in contract ↗" (opens the contract in a new tab so unsaved form changes are kept; values refresh on return).
 */
export function SalaryFromContract({ employeeId }: { employeeId: number }) {
  const { data: contract, isPending } = useCurrentContract(employeeId);
  const href = contract ? paths.payroll.updateContract(contract.id) : paths.payroll.createContract(employeeId);
  const cells: [string, string][] = [
    ['Basic Salary', isPending ? '' : show(contract?.wage)],
    ['Monthly CTC', isPending ? '' : show(contract?.monthly_ctc)],
    ['Salary Per Hour', isPending ? '' : show(contract?.hourly_wage)],
    ['Contract End Date', isPending ? '' : (contract?.contract_end_date ?? '-')],
  ];
  return (
    <div className="sm:col-span-2 lg:col-span-3" aria-label="Salary from the contract" role="group">
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span className="text-xs font-medium">Salary (from the contract)</span>
        <a href={href} target="_blank" rel="noopener" className="inline-flex items-center gap-0.5 text-xs font-medium text-primary hover:underline">
          {contract ? 'Edit in contract' : 'Create contract'} <ArrowUpRight className="size-3.5" />
        </a>
      </div>
      <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {cells.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <span className="mb-1.5 block text-xs font-medium">{label}</span>
            <output aria-label={label}
              className={`flex h-9 items-center rounded-md border border-input bg-muted px-3 text-xs ${value === '-' ? 'text-muted-foreground' : 'text-primary'}`}>
              {value}
            </output>
          </div>
        ))}
      </div>
    </div>
  );
}
