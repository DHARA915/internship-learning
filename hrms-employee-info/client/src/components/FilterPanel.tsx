import { useMemo, useState } from 'react';
import { useApp } from '@/context';
import { FILTER_FIELDS, NO_VALUE_OPS, OPERATOR_LABELS, type FilterFieldDef } from '@/lib/fields';
import type { FilterCriterion, FilterValue } from '@/lib/types';
import { cn } from '@/lib/cn';
import Icon from './Icon';
import { Button } from './ui/Button';
import { Checkbox, FieldError, Input, Select } from './ui/Field';
import { SearchBox } from './ui/SearchBox';

interface Draft { op: string; value?: FilterValue }
interface Option { value: string | number; label: string }

interface Props {
  applied: FilterCriterion[];
  onApply: (f: FilterCriterion[]) => void;
  onClose: () => void;
}

/** Left-side filter panel: tick a field, pick a condition, enter a value, Apply. */
export default function FilterPanel({ applied, onApply, onClose }: Props) {
  const { meta, lookups } = useApp();
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState<Record<string, Draft>>(
    () => Object.fromEntries(applied.map((f) => [f.field, { op: f.op, value: f.value }])),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  const fields = useMemo(
    () => FILTER_FIELDS.filter((f) => f.label.toLowerCase().includes(search.toLowerCase())),
    [search],
  );

  const ops = (f: FilterFieldDef) => meta.operators?.[f.type] ?? [];
  const optionsFor = (f: FilterFieldDef): Option[] => (f.type === 'lookup' && f.source
    ? lookups[f.source].map((o) => ({ value: o.id, label: o.name }))
    : (meta.picklists?.[f.field] ?? []).map((o) => ({ value: o, label: o })));

  const toggle = (f: FilterFieldDef) => {
    setDraft((d) => {
      const n = { ...d };
      if (n[f.field]) delete n[f.field];
      else n[f.field] = { op: ops(f)[0], value: f.type === 'lookup' || f.type === 'picklist' ? [] : '' };
      return n;
    });
    setErrors(({ [f.field]: _, ...rest }) => rest);
  };
  const update = (field: string, patch: Partial<Draft>) => setDraft((d) => ({ ...d, [field]: { ...d[field], ...patch } }));

  const apply = () => {
    const errs: Record<string, string> = {};
    const out: FilterCriterion[] = [];
    for (const f of FILTER_FIELDS) {
      const c = draft[f.field];
      if (!c) continue;
      const noValue = NO_VALUE_OPS.includes(c.op);
      if (!noValue) {
        const v = c.value;
        const empty = Array.isArray(v)
          ? (c.op === 'between' ? !(v[0] && v[1]) : v.length === 0)
          : !String(v ?? '').trim();
        if (empty) { errs[f.field] = c.op === 'between' ? 'Enter both dates' : 'Enter a value'; continue; }
      }
      out.push({ field: f.field, op: c.op, value: noValue ? undefined : c.value });
    }
    setErrors(errs);
    if (!Object.keys(errs).length) onApply(out);
  };

  return (
    <aside aria-label="Filter"
      className="flex max-h-[420px] w-full shrink-0 flex-col rounded-md border border-line bg-surface md:sticky md:top-4 md:max-h-[calc(100vh-140px)] md:w-[280px]">
      <div className="flex items-center justify-between border-b border-line px-3.5 py-2.5">
        <h4 className="text-md font-bold">Filter</h4>
        <Button variant="ghost" size="iconSm" onClick={onClose} aria-label="Close filter"><Icon name="x" /></Button>
      </div>
      <SearchBox size="sm" width="auto" className="mx-3.5 mb-1 mt-2.5 w-auto" placeholder="Search fields" value={search} onChange={setSearch} />
      <div className="px-3.5 pb-1 pt-2 text-sm font-bold text-ink-muted">Filter by Fields</div>
      <div className="flex-1 overflow-y-auto px-3.5 pb-2">
        {fields.map((f) => {
          const c = draft[f.field];
          return (
            <div key={f.field} className={cn('border-b border-line-soft py-0.5', c && 'pb-2')}>
              <Checkbox label={f.label} checked={!!c} onChange={() => toggle(f)} />
              {c && (
                <div className="flex flex-col gap-1.5 pl-[22px]">
                  <Select size="sm" value={c.op} aria-label={`${f.label} condition`} onChange={(e) => {
                    const op = e.target.value;
                    update(f.field, { op, value: op === 'between' ? ['', ''] : (f.type === 'date' ? '' : c.value) });
                  }}>
                    {ops(f).map((o) => <option key={o} value={o}>{OPERATOR_LABELS[o]}</option>)}
                  </Select>
                  {!NO_VALUE_OPS.includes(c.op) && (
                    <FilterValueInput f={f} draft={c} options={optionsFor(f)} invalid={!!errors[f.field]}
                      onChange={(value) => update(f.field, { value })} />
                  )}
                  <FieldError>{errors[f.field]}</FieldError>
                </div>
              )}
            </div>
          );
        })}
        {!fields.length && <div className="p-3 text-ink-muted">No fields found</div>}
      </div>
      <div className="flex gap-2 border-t border-line px-3.5 py-2.5">
        <Button onClick={apply}>Apply</Button>
        <Button variant="secondary" disabled={!Object.keys(draft).length && !applied.length}
          onClick={() => { setDraft({}); setErrors({}); onApply([]); }}>
          Clear
        </Button>
      </div>
    </aside>
  );
}

interface ValueProps {
  f: FilterFieldDef; draft: Draft; options: Option[]; invalid: boolean; onChange: (v: FilterValue) => void;
}

function FilterValueInput({ f, draft, options, invalid, onChange }: ValueProps) {
  const [q, setQ] = useState('');
  const state = invalid ? 'invalid' : 'default';

  if (f.type === 'text') {
    return <Input size="sm" state={state} placeholder="Enter value" value={String(draft.value ?? '')}
      aria-label={`${f.label} value`} onChange={(e) => onChange(e.target.value)} />;
  }
  if (f.type === 'date') {
    if (draft.op === 'between') {
      const [a = '', b = ''] = (Array.isArray(draft.value) ? draft.value : []) as string[];
      return (
        <div className="flex flex-col gap-1">
          <Input size="sm" state={state} type="date" value={a} aria-label="From" onChange={(e) => onChange([e.target.value, b])} />
          <span className="text-sm text-ink-muted">and</span>
          <Input size="sm" state={state} type="date" value={b} aria-label="To" onChange={(e) => onChange([a, e.target.value])} />
        </div>
      );
    }
    return <Input size="sm" state={state} type="date" value={String(draft.value ?? '')}
      aria-label={`${f.label} value`} onChange={(e) => onChange(e.target.value)} />;
  }

  const selected = (Array.isArray(draft.value) ? draft.value : []) as (string | number)[];
  const shown = options.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()));
  const toggle = (v: string | number) => {
    const next = selected.includes(v) ? selected.filter((x) => x !== v) : [...selected, v];
    onChange(next as FilterValue);
  };
  return (
    <div className={cn('rounded border px-2 py-1', invalid ? 'border-danger' : 'border-line')}>
      {options.length > 6 && (
        <input className="mb-1 h-[26px] w-full border-0 border-b border-line outline-none" placeholder="Search"
          value={q} onChange={(e) => setQ(e.target.value)} />
      )}
      <div className="max-h-[150px] overflow-y-auto">
        {shown.map((o) => (
          <Checkbox key={o.value} label={o.label} checked={selected.includes(o.value)} onChange={() => toggle(o.value)} />
        ))}
        {!shown.length && <div className="text-ink-muted">No options</div>}
      </div>
    </div>
  );
}
