import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useCurrentContract } from '@/hooks/queries/payroll/useContracts';
import { ContractFormDialog, isContractEnded } from '@/modules/payroll';
import { Button } from '@/components/ui/button';

const show = (value: number | null | undefined) => (value === null || value === undefined ? '-' : String(value));

/**
 * Work Information → "Salary (from the contract)": read-only values from the employee's current contract,
 * with "Edit in contract": the same Contract window as Payroll → Contracts, opened over the form so nothing typed is lost; the values refresh when it is saved.
 */
export function SalaryFromContract({ employeeId }: { employeeId: number }) {
  const { data: contract, isPending } = useCurrentContract(employeeId);
  const [open, setOpen] = useState(false);
  // An ended (Expired or Terminated) contract is final: the next step is a new contract, not an edit.
  const editable = !!contract && !isContractEnded(contract.contract_status);
  const cells: [string, string][] = [
    ['Annual Basic Salary', isPending ? '' : show(contract?.annual_basic)],
    ['Monthly Basic Salary', isPending ? '' : show(contract?.annual_basic === null || !contract ? null : contract.wage)],
    ['Salary Per Hour', isPending ? '' : show(contract?.hourly_wage)],
    ['Contract End Date', isPending ? '' : (contract?.contract_end_date ?? '-')],
  ];
  return (
    <div className="sm:col-span-2 lg:col-span-3" aria-label="Salary from the contract" role="group">
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <span className="text-xs font-medium">Salary (from the contract)</span>
        <Button variant="link" size="sm" type="button" className="h-auto gap-0.5 p-0 text-xs" onClick={() => setOpen(true)}>
          {editable ? 'Edit in contract' : 'Create contract'} <ArrowUpRight className="size-3.5" />
        </Button>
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
      {/* The window sits in a portal but, for React, still inside the employee form: its own submit must not reach that form. */}
      <div onSubmit={(event) => event.stopPropagation()}>
        <ContractFormDialog target={open ? (editable && contract ? contract.id : 'new') : null} employeeId={employeeId} onClose={() => setOpen(false)} />
      </div>
    </div>
  );
}
