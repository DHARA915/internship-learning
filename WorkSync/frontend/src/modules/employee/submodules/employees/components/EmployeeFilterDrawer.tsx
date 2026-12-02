import { useState, type ReactNode } from 'react';
import { Briefcase, Check, ChevronDown, User, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { EmployeeFilters, EmployeeLookups } from '../types/employee.types';

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  search: string;
  filters: EmployeeFilters;
  lookups: EmployeeLookups | undefined;
  onApply: (filters: EmployeeFilters, search: string) => void;
}

const label = 'mb-1.5 block text-[10.5px] font-bold tracking-wide text-text-label uppercase';

/** "Filter Employees" drawer (Horilla layout). Edits a draft; nothing changes until Apply. */
export function EmployeeFilterDrawer({ open, onOpenChange, search, filters, lookups, onApply }: Props) {
  const [draft, setDraft] = useState<EmployeeFilters>(filters);
  const [name, setName] = useState(search);
  const [find, setFind] = useState('');
  const set = (k: keyof EmployeeFilters, v: string) => setDraft((d) => ({ ...d, [k]: v || undefined }));
  const show = (text: string) => !find || text.toLowerCase().includes(find.toLowerCase());

  const sel = (k: keyof EmployeeFilters, text: string, opts: { id: number | string; name: string }[] | undefined, ph: string) => show(text) && (
    <div>
      <label htmlFor={`f-${k}`} className={label}>{text}</label>
      <Select id={`f-${k}`} look="filter" size="lg" value={draft[k] ?? ''} onChange={(e) => set(k, e.target.value)}>
        <option value="">{ph}</option>
        {opts?.map((o) => <option key={o.id} value={String(o.id)}>{o.name}</option>)}
      </Select>
    </div>
  );
  const positions = lookups?.jobPositions.filter((p) => !draft.department_id || String(p.department_id) === draft.department_id);

  return (
    <Sheet open={open} onOpenChange={(o) => { if (o) { setDraft(filters); setName(search); } onOpenChange(o); }}>
      <SheetContent title="Filter Employees" footer={(
        <>
          <Button variant="link" className="gap-1 text-[12.5px] font-semibold text-danger-text" onClick={() => { setDraft({}); setName(''); onApply({}, ''); }}>
            <X className="size-3.5" /> Clear all
          </Button>
          <Button className="h-[35px] rounded-lg px-4 text-[12.5px] font-semibold" onClick={() => onApply(draft, name.trim())}>
            <Check className="size-3.5" /> Apply
          </Button>
        </>
      )}>
        <div className="border-b border-border px-5 pb-4">
          <input placeholder="Find a filter" aria-label="Find a filter" value={find} onChange={(e) => setFind(e.target.value)}
            className="h-9 w-full rounded-lg border border-line-filter bg-surface-find px-3 text-[12.5px] outline-none focus:border-primary" />
        </div>
        <div className="space-y-4 px-5 py-4">
          {show('Name or Badge ID') && (
            <div>
              <label htmlFor="f-name" className={label}>Name or Badge ID</label>
              <Input id="f-name" size="md" className="h-[38px] rounded-lg border-line-filter text-[12.5px]" placeholder="e.g. John, EMP0001"
                value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          )}
          <Accordion icon={<Briefcase className="size-4" />} title="Work Info" defaultOpen>
            {show('Email') && (
              <div>
                <label htmlFor="f-email" className={label}>Email</label>
                <Input id="f-email" className="h-[38px] rounded-lg border-line-filter text-[12.5px]" placeholder="Email" value={draft.email ?? ''} onChange={(e) => set('email', e.target.value)} />
              </div>
            )}
            {sel('company_id', 'Company', lookups?.companies, 'Select company…')}
            {sel('reporting_manager_id', 'Reporting Manager', lookups?.managers, 'Search employee…')}
            {sel('department_id', 'Department', lookups?.departments, 'Select department…')}
            {sel('job_position_id', 'Job Position', positions, 'Select job position…')}
            {sel('shift_id', 'Shift', lookups?.shifts, 'Select shift…')}
            {sel('tag_id', 'Employee Tag', lookups?.tags, 'Select employee tag…')}
            {show('Active?') && (
              <div>
                <span className={label}>Active?</span>
                <div role="radiogroup" className="grid grid-cols-3 overflow-hidden rounded-lg border border-line-filter">
                  {([['', 'Any'], ['true', 'Yes'], ['false', 'No']] as const).map(([v, t], i) => (
                    <button key={t} type="button" role="radio" aria-checked={(draft.is_active ?? '') === v} onClick={() => set('is_active', v)}
                      className={cn('h-[34px] text-xs font-medium', i > 0 && 'border-l border-line-filter',
                        (draft.is_active ?? '') === v ? 'bg-primary/[0.08] text-primary' : 'text-text-label hover:text-foreground')}>{t}</button>
                  ))}
                </div>
              </div>
            )}
          </Accordion>
          <Accordion icon={<User className="size-4" />} title="Employment & Personal">
            {sel('work_type_id', 'Work Type', lookups?.workTypes, '---------')}
            {sel('employee_type_id', 'Employee Type', lookups?.employeeTypes, '---------')}
            {sel('gender', 'Gender', ['Male', 'Female', 'Other'].map((g) => ({ id: g, name: g })), '---------')}
            {show('Date of Joining') && (
              <div>
                <span className={label}>Date of Joining</span>
                <div className="grid grid-cols-2 gap-3">
                  <Input type="date" aria-label="Joined from" className="h-[38px] rounded-lg border-line-filter" value={draft.joined_from ?? ''} onChange={(e) => set('joined_from', e.target.value)} />
                  <Input type="date" aria-label="Joined to" className="h-[38px] rounded-lg border-line-filter" value={draft.joined_to ?? ''} onChange={(e) => set('joined_to', e.target.value)} />
                </div>
              </div>
            )}
          </Accordion>
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Accordion({ icon, title, children, defaultOpen = false }: { icon: ReactNode; title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 py-1.5 text-[13px] font-bold">
        <ChevronDown className={cn('size-3 text-text-label transition-transform', !open && '-rotate-90')} />{icon}{title}
      </button>
      {open && <div className="mt-2 space-y-3.5">{children}</div>}
    </section>
  );
}
