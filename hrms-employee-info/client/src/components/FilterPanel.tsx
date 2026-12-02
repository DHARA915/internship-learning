import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';
import { useApp } from '@/context';
import { FILTER_FIELDS, NO_VALUE_OPS, OPERATOR_LABELS } from '@/lib/fields';
import { EMPTY_FILTERS, type FilterState } from '@/lib/employeeFilters';
import type { FilterCriterion, FilterValue, Lookup } from '@/lib/types';
import Icon, { type IconName } from './Icon';
import { Button } from './ui/Button';
import { FieldError, FormRow, Input, Select } from './ui/Field';
import { SearchBox } from './ui/SearchBox';

interface Props {
  value: FilterState;
  nameOrId: string;
  onApply: (f: FilterState, nameOrId: string) => void;
  onClose: () => void;
}

/** Right-side "Filter Employees" drawer (Horilla style). */
export default function FilterPanel({ value, nameOrId, onApply, onClose }: Props) {
  const { meta, lookups } = useApp();
  const [draft, setDraft] = useState<FilterState>(value);
  const [name, setName] = useState(nameOrId);
  const [find, setFind] = useState('');
  const [advErrors, setAdvErrors] = useState<Record<number, string>>({});

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = <K extends keyof FilterState>(k: K, v: FilterState[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const show = (label: string) => !find || label.toLowerCase().includes(find.toLowerCase());

  const apply = () => {
    const errs: Record<number, string> = {};
    draft.advanced.forEach((c, i) => {
      if (NO_VALUE_OPS.includes(c.op)) return;
      const v = c.value;
      const empty = Array.isArray(v) ? (c.op === 'between' ? !(v[0] && v[1]) : v.length === 0) : !String(v ?? '').trim();
      if (empty) errs[i] = c.op === 'between' ? 'Enter both dates' : 'Enter a value';
    });
    setAdvErrors(errs);
    if (!Object.keys(errs).length) onApply(draft, name.trim());
  };

  const select = (key: keyof FilterState, label: string, options: Lookup[] | string[], placeholder: string) => show(label) && (
    <FormRow look="filter" label={label} htmlFor={`flt-${key}`}>
      <Select look="filter" size="lg" id={`flt-${key}`} value={draft[key] as string} onChange={(e) => set(key, e.target.value as never)}>
        <option value="">{placeholder}</option>
        {options.map((o) => (typeof o === 'string'
          ? <option key={o} value={o}>{o}</option>
          : <option key={o.id} value={String(o.id)}>{o.name}</option>))}
      </Select>
    </FormRow>
  );

  const dateRange = (label: string, from: keyof FilterState, to: keyof FilterState) => show(label) && (
    <div>
      <span className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-wide text-ink-label">{label}</span>
      <div className="grid grid-cols-2 gap-3">
        <Input look="filter" size="lg" type="date" aria-label={`${label} from`} value={draft[from] as string} onChange={(e) => set(from, e.target.value as never)} />
        <Input look="filter" size="lg" type="date" aria-label={`${label} to`} value={draft[to] as string} onChange={(e) => set(to, e.target.value as never)} />
      </div>
    </div>
  );

  const pick = meta.picklists ?? {};

  return createPortal(
    <div className="fixed inset-0 z-[60]">
      <div className="absolute inset-0 animate-fade bg-backdrop/35" onClick={onClose} />
      <aside aria-label="Filter Employees" role="dialog" aria-modal="true"
        className="absolute inset-y-0 right-0 flex w-[420px] max-w-full animate-slide flex-col bg-surface text-ink shadow-drawer">
        <div className="flex items-center justify-between px-5 py-4">
          <h3 className="text-[16.8px] font-bold">Filter Employees</h3>
          <button type="button" onClick={onClose} aria-label="Close filter"
            className="grid h-7 w-7 place-items-center rounded-full bg-surface-find text-ink-label hover:text-ink">
            <Icon name="x" size={14} />
          </button>
        </div>
        <div className="border-b border-line-card px-5 pb-4">
          <SearchBox look="find" width="auto" icon={false} placeholder="Find a filter" value={find} onChange={setFind} />
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {show('Name or Employee ID') && (
            <FormRow look="filter" label="Name or Employee ID" htmlFor="flt-name">
              <Input look="filter" size="lg" id="flt-name" placeholder="e.g. Priya, EMP001" value={name} onChange={(e) => setName(e.target.value)} />
            </FormRow>
          )}

          <Accordion icon="briefcase" title="Work Info" defaultOpen>
            {show('Email') && (
              <FormRow look="filter" label="Email" htmlFor="flt-email">
                <Input look="filter" size="lg" id="flt-email" placeholder="Email" value={draft.email} onChange={(e) => set('email', e.target.value)} />
              </FormRow>
            )}
            {select('department_id', 'Department', lookups.departments, 'Select department…')}
            {select('designation_id', 'Designation', lookups.designations, 'Select designation…')}
            {select('location_id', 'Location', lookups.locations, 'Select location…')}
            {select('reporting_manager_id', 'Reporting Manager', lookups.employees, 'Search employee…')}
            <div className="grid grid-cols-2 gap-3">
              {select('role', 'Role', pick.role ?? [], '---------')}
              {select('employment_type', 'Employment Type', pick.employment_type ?? [], '---------')}
            </div>
            {select('source_of_hire', 'Source of Hire', pick.source_of_hire ?? [], '---------')}
            {show('Active?') && (
              <div>
                <span className="mb-1.5 block text-[10.5px] font-bold uppercase tracking-wide text-ink-label">Active?</span>
                <Segmented value={draft.status} onChange={(v) => set('status', v)}
                  options={[{ value: 'any', label: 'Any' }, { value: 'active', label: 'Yes' }, { value: 'inactive', label: 'No' }]} />
              </div>
            )}
            {dateRange('Date of Joining', 'joined_from', 'joined_to')}
          </Accordion>

          <Accordion icon="users" title="Personal Info">
            <div className="grid grid-cols-2 gap-3">
              {select('gender', 'Gender', pick.gender ?? [], '---------')}
              {select('marital_status', 'Marital Status', pick.marital_status ?? [], '---------')}
            </div>
            {dateRange('Date of Birth', 'dob_from', 'dob_to')}
          </Accordion>

          <Accordion icon="sliders" title="Advanced" defaultOpen={draft.advanced.length > 0}>
            {draft.advanced.map((c, i) => (
              <AdvancedRow key={i} rule={c} error={advErrors[i]}
                onChange={(r) => set('advanced', draft.advanced.map((x, j) => (j === i ? r : x)))}
                onRemove={() => set('advanced', draft.advanced.filter((_, j) => j !== i))} />
            ))}
            <Button variant="link" className="text-xs font-medium" onClick={() => set('advanced', [...draft.advanced, { field: 'first_name', op: 'contains', value: '' }])}>
              <Icon name="plus" size={13} /> Add filter
            </Button>
          </Accordion>
        </div>

        <div className="flex items-center justify-between border-t border-line-card px-5 py-4">
          <Button variant="linkDanger" className="text-[12.5px]" onClick={() => { setDraft(EMPTY_FILTERS); setName(''); onApply(EMPTY_FILTERS, ''); }}>
            <Icon name="x" size={13} /> Clear all
          </Button>
          <Button className="h-[35px] rounded-lg px-4 text-[12.5px] font-semibold" onClick={apply}>
            <Icon name="check" size={14} /> Apply
          </Button>
        </div>
      </aside>
    </div>,
    document.body,
  );
}

function Accordion({ icon, title, children, defaultOpen = false }: { icon: IconName; title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className="flex w-full items-center gap-2 py-1.5 text-[13px] font-bold text-ink">
        <Icon name="chevronDown" size={12} className={cn('text-ink-label transition-transform', !open && '-rotate-90')} />
        <Icon name={icon} size={15} />
        {title}
      </button>
      {open && <div className="mt-2 space-y-3.5">{children}</div>}
    </section>
  );
}

function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div className="grid grid-cols-3 overflow-hidden rounded-lg border border-line-filter" role="radiogroup">
      {options.map((o, i) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cn('h-[34px] text-xs font-medium transition-colors', i > 0 && 'border-l border-line-filter',
            value === o.value ? 'bg-primary/[0.08] text-primary' : 'text-ink-label hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function AdvancedRow({ rule, error, onChange, onRemove }: {
  rule: FilterCriterion; error?: string; onChange: (r: FilterCriterion) => void; onRemove: () => void;
}) {
  const { meta, lookups } = useApp();
  const def = FILTER_FIELDS.find((f) => f.field === rule.field) ?? FILTER_FIELDS[0];
  const ops = meta.operators?.[def.type] ?? [];
  const blankFor = (type: string, op: string): FilterValue => (op === 'between' ? ['', ''] : type === 'lookup' || type === 'picklist' ? [] : '');
  const options = def.type === 'lookup' && def.source
    ? lookups[def.source].map((o) => ({ value: String(o.id), label: o.name }))
    : (meta.picklists?.[def.field] ?? []).map((o) => ({ value: o, label: o }));
  const state = error ? 'invalid' : 'default';

  let valueInput: ReactNode = null;
  if (!NO_VALUE_OPS.includes(rule.op)) {
    if (def.type === 'text') {
      valueInput = <Input look="filter" size="lg" state={state} placeholder="Value" aria-label="Filter value"
        value={String(rule.value ?? '')} onChange={(e) => onChange({ ...rule, value: e.target.value })} />;
    } else if (def.type === 'date') {
      if (rule.op === 'between') {
        const [a = '', b = ''] = (Array.isArray(rule.value) ? rule.value : []) as string[];
        valueInput = (
          <div className="grid grid-cols-2 gap-2">
            <Input look="filter" size="lg" state={state} type="date" aria-label="From" value={a} onChange={(e) => onChange({ ...rule, value: [e.target.value, b] })} />
            <Input look="filter" size="lg" state={state} type="date" aria-label="To" value={b} onChange={(e) => onChange({ ...rule, value: [a, e.target.value] })} />
          </div>
        );
      } else {
        valueInput = <Input look="filter" size="lg" state={state} type="date" aria-label="Filter value"
          value={String(rule.value ?? '')} onChange={(e) => onChange({ ...rule, value: e.target.value })} />;
      }
    } else {
      const sel = (Array.isArray(rule.value) ? rule.value : []) as (string | number)[];
      valueInput = (
        <Select look="filter" size="lg" state={state} aria-label="Filter value" value={sel.length ? String(sel[0]) : ''}
          onChange={(e) => {
            const v = e.target.value;
            onChange({ ...rule, value: v === '' ? [] : def.type === 'lookup' ? [Number(v)] : [v] } as FilterCriterion);
          }}>
          <option value="">Select…</option>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </Select>
      );
    }
  }

  return (
    <div className="space-y-2 rounded-lg border border-line-filter p-3">
      <div className="flex items-center gap-2">
        <Select look="filter" size="lg" aria-label="Filter field" value={rule.field} onChange={(e) => {
          const nd = FILTER_FIELDS.find((f) => f.field === e.target.value)!;
          const op = meta.operators?.[nd.type]?.[0] ?? 'is';
          onChange({ field: nd.field, op, value: blankFor(nd.type, op) });
        }}>
          {FILTER_FIELDS.map((f) => <option key={f.field} value={f.field}>{f.label}</option>)}
        </Select>
        <button type="button" onClick={onRemove} aria-label="Remove filter rule"
          className="grid h-[38px] w-[38px] shrink-0 place-items-center rounded-lg text-ink-label hover:bg-danger-soft hover:text-danger">
          <Icon name="trash" size={15} />
        </button>
      </div>
      <Select look="filter" size="lg" aria-label="Condition" value={rule.op}
        onChange={(e) => onChange({ ...rule, op: e.target.value, value: blankFor(def.type, e.target.value) })}>
        {ops.map((o) => <option key={o} value={o}>{OPERATOR_LABELS[o]}</option>)}
      </Select>
      {valueInput}
      <FieldError>{error}</FieldError>
    </div>
  );
}
