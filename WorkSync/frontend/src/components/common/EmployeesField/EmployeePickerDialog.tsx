import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { Input } from '@/components/ui/input';
import { Combobox } from '@/components/ui/combobox';
import { Avatar } from '@/components/ui/avatar';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { employeeLabel } from './employeeLabel';

/** An employee the picker can offer, with the work info its filters use. */
export interface PickerEmployee {
  id: number; name: string; badge_id: string | null; photo_url: string | null;
  department_id?: number | null; job_position_id?: number | null; company_id?: number | null; work_type_id?: number | null;
  shift_id?: number | null; employee_type_id?: number | null; job_role_id?: number | null; date_joining?: string | null;
}

type WorkKey = 'department_id' | 'job_position_id' | 'company_id' | 'work_type_id' | 'shift_id' | 'employee_type_id' | 'job_role_id';
type Filters = Partial<Record<WorkKey | 'joined_from' | 'joined_to', string>>;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employees: PickerEmployee[];
  /** Ids already chosen in the form (ticked when the picker opens). */
  value: number[];
  onAdd: (ids: number[]) => void;
}


/** Accordion section of the filter panel. */
function Section({ title, defaultOpen, children }: { title: string; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <div className="border-b border-border">
      <Button variant="bare" type="button" aria-expanded={open} onClick={() => setOpen((previousOpen) => !previousOpen)} className="flex w-full items-center justify-between py-3 text-[13px] font-semibold">
        {title}<ChevronDown className={cn('size-4 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </Button>
      {open && <div className="space-y-2.5 pb-3">{children}</div>}
    </div>
  );
}

/**
 * Horilla employee picker (the "Filter" button next to an Employees field): filters on the left (name or badge,
 * work info, joining date), the matching employees with checkboxes on the right, "N selected", Cancel / Add.
 */
export function EmployeePickerDialog({ open, onOpenChange, employees, value, onAdd }: Props) {
  const { data: lookups } = useEmployeeLookups();
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState<Filters>({});
  const [picked, setPicked] = useState<Set<number>>(new Set());

  // Start fresh each time it opens, from the ids already in the form.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open && !wasOpen.current) {
      setPicked(new Set(value));
      setSearch('');
      setFilters({});
    }
    wasOpen.current = open;
  }, [open, value]);

  const options = (list?: { id: number; name: string }[]) => (list ?? []).map((item) => ({ value: String(item.id), label: item.name }));
  const workFields: [WorkKey, string, { id: number; name: string }[] | undefined][] = [
    ['department_id', 'Department', lookups?.departments],
    ['job_position_id', 'Job position', lookups?.jobPositions.filter((jobPosition) => !filters.department_id || String(jobPosition.department_id) === filters.department_id)],
    ['company_id', 'Company', lookups?.companies],
    ['work_type_id', 'Work type', lookups?.workTypes],
    ['shift_id', 'Shift', lookups?.shifts],
    ['employee_type_id', 'Employee type', lookups?.employeeTypes],
    ['job_role_id', 'Job role', lookups?.jobRoles.filter((jobRole) => !filters.job_position_id || String(jobRole.job_position_id) === filters.job_position_id)],
  ];
  const set = (key: keyof Filters, currentValue: string) => setFilters((previousFilters) => ({ ...previousFilters, [key]: currentValue || undefined }));

  const shown = useMemo(() => {
    const queryBuilder = search.trim().toLowerCase();
    return employees.filter((employee) => (!queryBuilder || employee.name.toLowerCase().includes(queryBuilder) || (employee.badge_id ?? '').toLowerCase().includes(queryBuilder))
      && workFields.every(([key]) => !filters[key] || String(employee[key] ?? '') === filters[key])
      && (!filters.joined_from || (!!employee.date_joining && employee.date_joining >= filters.joined_from))
      && (!filters.joined_to || (!!employee.date_joining && employee.date_joining <= filters.joined_to)));
    // workFields only changes with lookups / filters, which are listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employees, search, filters]);

  const allShown = shown.length > 0 && shown.every((pickerEmployee) => picked.has(pickerEmployee.id));
  const toggle = (id: number) => setPicked((previousPicked) => { const updated = new Set(previousPicked); if (updated.has(id)) updated.delete(id); else updated.add(id); return updated; });
  const toggleShown = () => setPicked((previousPicked) => {
    const updated = new Set(previousPicked);
    shown.forEach((pickerEmployee) => (allShown ? updated.delete(pickerEmployee.id) : updated.add(pickerEmployee.id)));
    return updated;
  });
  const check = 'size-4 cursor-pointer rounded-sm accent-primary';

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[80] bg-backdrop" />
        <DialogPrimitive.Content aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-[80] flex h-[640px] max-h-[calc(100vh-32px)] w-[700px] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-lg bg-card text-foreground shadow-pop sm:flex-row">
          <aside className="flex min-h-0 flex-col border-border p-5 sm:w-[280px] sm:border-r max-sm:max-h-[40vh] max-sm:border-b">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold">Filters</h3>
              <Button variant="link" onClick={() => { setSearch(''); setFilters({}); }} className="text-[13px]">Reset filters</Button>
            </div>
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label="Name or Badge ID" placeholder="Name or Badge ID" value={search} onChange={(event) => setSearch(event.target.value)} className="h-[38px] pl-9" />
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto pr-1">
              <Section title="Work info" defaultOpen>
                {workFields.map(([key, label, list]) => (
                  <div key={key}>
                    <label htmlFor={`picker-${key}`} className="mb-1 block text-xs font-medium text-text-soft">{label}</label>
                    <Combobox id={`picker-${key}`} look="form" aria-label={label} value={filters[key] ?? ''} onChange={(currentValue) => set(key, currentValue)} options={options(list)} placeholder="" />
                  </div>
                ))}
              </Section>
              <Section title="Joining date">
                {(['joined_from', 'joined_to'] as const).map((key) => (
                  <div key={key}>
                    <label htmlFor={`picker-${key}`} className="mb-1 block text-xs font-medium text-text-soft">{key === 'joined_from' ? 'From' : 'To'}</label>
                    <Input id={`picker-${key}`} type="date" value={filters[key] ?? ''} onChange={(event) => set(key, event.target.value)} className="h-[38px]" />
                  </div>
                ))}
              </Section>
            </div>
          </aside>

          <section className="flex min-h-0 min-w-0 flex-1 flex-col p-5">
            <div className="mb-3 flex items-start justify-between">
              <div>
                <DialogPrimitive.Title className="text-[17px] font-bold">Employees</DialogPrimitive.Title>
                <p className="text-[13px] text-muted-foreground">{shown.length} / {employees.length}</p>
              </div>
              <DialogPrimitive.Close aria-label="Close" className="grid size-7 place-items-center rounded-full text-text-label hover:bg-muted hover:text-foreground">
                <X className="size-4" />
              </DialogPrimitive.Close>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto rounded-md border border-border">
              <table className="w-full text-[13px]">
                <thead className="sticky top-0 z-[1] bg-muted">
                  <tr>
                    <th className="w-11 px-3 py-2.5"><FormField type="checkbox" name="select-all-shown" aria-label="Select all shown" inputClassName={check} value={allShown} onChange={toggleShown} /></th>
                    <th className="py-2.5 text-left text-[11px] font-semibold tracking-wide text-text-soft uppercase">Employee</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((pickerEmployee) => (
                    <tr key={pickerEmployee.id} onClick={() => toggle(pickerEmployee.id)} className={cn('cursor-pointer border-t border-border hover:bg-muted/60', picked.has(pickerEmployee.id) && 'bg-primary/5')}>
                      <td className="px-3 py-2" onClick={(event) => event.stopPropagation()}><FormField type="checkbox" name="select-employee" aria-label={`Select ${pickerEmployee.name}`} inputClassName={check} value={picked.has(pickerEmployee.id)} onChange={() => toggle(pickerEmployee.id)} /></td>
                      <td className="py-2"><span className="flex items-center gap-2.5"><Avatar size="xs" src={pickerEmployee.photo_url} alt="" />{employeeLabel(pickerEmployee)}</span></td>
                    </tr>
                  ))}
                  {!shown.length && <tr><td colSpan={2} className="px-3 py-8 text-center text-muted-foreground">No employees match these filters</td></tr>}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-right text-[13px] text-muted-foreground"><b className="text-foreground">{picked.size}</b> selected</p>
            <div className="mt-2 flex justify-end gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button onClick={() => { onAdd([...picked]); onOpenChange(false); }}>Add</Button>
            </div>
          </section>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
