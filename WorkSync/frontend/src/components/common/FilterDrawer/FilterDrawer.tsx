import { useState, type ReactNode } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Combobox } from '@/components/ui/combobox';
import { MultiCombobox } from '@/components/ui/multi-combobox';
import type { FilterField, FilterSection, FilterValues } from './types';

const labelCls = 'mb-1.5 block text-[10.5px] font-bold tracking-wide text-text-label uppercase';
const inputCls = 'h-[38px] rounded-lg border-line-filter text-[13px]';

interface FilterDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** e.g. "Filter Employees" */
  title: string;
  sections: FilterSection[];
  /** Applied values; the drawer edits a copy and only reports on Apply / Clear all. */
  values: FilterValues;
  onApply: (values: FilterValues) => void;
}

/**
 * Horilla-style filter drawer, driven by config. Any module can use it:
 *   <FilterDrawer title="Filter Employees" sections={...} values={filters} onApply={setFilters} />
 */
export function FilterDrawer({ open, onOpenChange, title, sections, values, onApply }: FilterDrawerProps) {
  const [draft, setDraft] = useState<FilterValues>(values);
  const [find, setFind] = useState('');
  const set = (k: string, v: string) => setDraft((d) => ({ ...d, [k]: v || undefined }));
  const match = (f: FilterField) => !find || f.label.toLowerCase().includes(find.toLowerCase());
  const clean = (v: FilterValues) => Object.fromEntries(Object.entries(v).filter(([, value]) => value)) as FilterValues;

  const renderField = (f: FilterField): ReactNode => {
    if (!match(f)) return null;
    const id = `filter-${f.key}`;
    const wrap = (node: ReactNode) => <div key={f.key} className={f.half ? 'col-span-1 min-w-0' : 'col-span-2 min-w-0'}>{node}</div>;
    switch (f.type) {
      case 'number':
        return wrap(<>
          <label htmlFor={id} className={labelCls}>{f.label}</label>
          <Input id={id} type="number" min={0} inputMode="decimal" className={inputCls} placeholder={f.placeholder ?? f.label} value={draft[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />
        </>);
      case 'multiselect':
        return wrap(<>
          <label htmlFor={id} className={labelCls}>{f.label}</label>
          <MultiCombobox id={id} aria-label={f.label} value={(draft[f.key] ?? '').split(',').filter(Boolean)} onChange={(v) => set(f.key, v.join(','))}
            options={f.options.map((option) => ({ value: String(option.value), label: option.label }))} placeholder={f.placeholder ?? `Select ${f.label.toLowerCase()}...`} />
        </>);
      case 'text':
        return wrap(
          <div>
            <label htmlFor={id} className={labelCls}>{f.label}</label>
            <Input id={id} className={inputCls} placeholder={f.placeholder ?? f.label} value={draft[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />
          </div>
        );
      case 'select': {
        const options = typeof f.options === 'function' ? f.options(draft) : f.options;
        return wrap(
          <div>
            <label htmlFor={id} className={labelCls}>{f.label}</label>
            <Combobox id={id} value={draft[f.key] ?? ''} onChange={(v) => set(f.key, v)} options={options.map((option) => ({ value: String(option.value), label: option.label }))}
              placeholder={f.placeholder ?? `Select ${f.label.toLowerCase()}...`} />
          </div>
        );
      }
      case 'segmented':
        return wrap(
          <div>
            <span className={labelCls}>{f.label}</span>
            <div role="radiogroup" aria-label={f.label} className="flex overflow-hidden rounded-lg border border-line-filter">
              {f.options.map((option, index) => {
                const on = (draft[f.key] ?? '') === String(option.value);
                return (
                  <Button key={option.label} variant="ghost" role="radio" aria-checked={on} onClick={() => set(f.key, String(option.value))}
                    className={cn('h-[34px] flex-1 rounded-none border-0 text-xs font-medium', index > 0 && 'border-l border-line-filter',
                      on ? 'bg-primary/[0.08] text-primary hover:bg-primary/[0.08] hover:text-primary' : 'text-text-label hover:bg-transparent hover:text-foreground')}>{option.label}</Button>
                );
              })}
            </div>
          </div>
        );
      case 'dateRange':
        return wrap(
          <div>
            <span className={labelCls}>{f.label}</span>
            <div className="grid grid-cols-2 gap-3">
              <Input type="date" aria-label={`${f.label} from`} className={inputCls} value={draft[f.key] ?? ''} onChange={(e) => set(f.key, e.target.value)} />
              <Input type="date" aria-label={`${f.label} to`} className={inputCls} value={draft[f.toKey] ?? ''} onChange={(e) => set(f.toKey, e.target.value)} />
            </div>
          </div>
        );
    }
  };

  return (
    <Sheet open={open} onOpenChange={(o) => { if (o) { setDraft(values); setFind(''); } onOpenChange(o); }}>
      <SheetContent title={title} footer={(
        <>
          <Button variant="link" className="gap-1 text-[12.5px] font-semibold text-danger-text" onClick={() => { setDraft({}); onApply({}); }}>
            <X className="size-3.5" /> Clear all
          </Button>
          <Button className="h-[35px] rounded-lg px-4 text-[12.5px] font-semibold" onClick={() => onApply(clean(draft))}>
            <Check className="size-3.5" /> Apply
          </Button>
        </>
      )}>
        <div className="border-b border-border px-5 pb-4">
          <input placeholder="Find a filter" aria-label="Find a filter" value={find} onChange={(e) => setFind(e.target.value)}
            className="h-9 w-full rounded-lg border border-line-filter bg-surface-find px-3 text-[12.5px] outline-none focus:border-primary" />
        </div>
        <div className="space-y-4 px-5 py-4">
          {sections.map((section, index) => (section.title
            ? <Accordion key={section.title} title={section.title} icon={section.icon} defaultOpen={section.defaultOpen}>{section.fields.map(renderField)}</Accordion>
            : <div key={index} className="grid grid-cols-2 gap-x-3 gap-y-3.5">{section.fields.map(renderField)}</div>))}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function Accordion({ title, icon, defaultOpen = false, children }: { title: string; icon?: ReactNode; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section>
      <Button variant="ghost" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="h-auto w-full justify-start gap-2 rounded-none border-0 px-0 py-1.5 text-[13px] font-bold hover:bg-transparent">
        <ChevronDown className={cn('size-3 text-text-label transition-transform', !open && '-rotate-90')} />{icon}{title}
      </Button>
      {open && <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-3.5">{children}</div>}
    </section>
  );
}
