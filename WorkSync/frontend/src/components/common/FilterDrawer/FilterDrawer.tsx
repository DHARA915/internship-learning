import { useState, type ReactNode } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Sheet, SheetContent } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { Input } from '@/components/ui/input';
import { Combobox } from '@/components/ui/combobox';
import { MultiCombobox } from '@/components/ui/multi-combobox';
import type { FilterField, FilterSection, FilterValues } from './types';

const labelCls = 'mb-1.5 block text-[10.5px] font-bold tracking-wide text-text-label uppercase';
const inputCls = 'h-[38px] rounded-lg border-line-filter text-[13px]';

/** A filter with a single possible value: shown as already selected, without a dropdown (and nothing to apply, it fits everyone in the list). */
const Fixed = ({ label, text }: { label: string; text: string }) => (
  <div>
    <span className={labelCls}>{label}</span>
    <p className="flex h-[38px] items-center rounded-lg border border-line-filter bg-muted/50 px-3 text-[13px] text-foreground" aria-label={`${label}: ${text}`}>{text}</p>
  </div>
);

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
  const set = (key: string, value: string) => setDraft((previousDraft) => ({ ...previousDraft, [key]: value || undefined }));
  const match = (filterField: FilterField) => !find || filterField.label.toLowerCase().includes(find.toLowerCase());
  const clean = (filterValues: FilterValues) => Object.fromEntries(Object.entries(filterValues).filter(([, value]) => value)) as FilterValues;

  const renderField = (filterField: FilterField): ReactNode => {
    if (!match(filterField)) return null;
    const id = `filter-${filterField.key}`;
    const wrap = (node: ReactNode) => <div key={filterField.key} className={filterField.half ? 'col-span-1 min-w-0' : 'col-span-2 min-w-0'}>{node}</div>;
    switch (filterField.type) {
      case 'number':
        return wrap(<>
          <label htmlFor={id} className={labelCls}>{filterField.label}</label>
          <Input id={id} type="number" min={0} inputMode="decimal" className={inputCls} placeholder={filterField.placeholder ?? filterField.label} value={draft[filterField.key] ?? ''} onChange={(event) => set(filterField.key, event.target.value)} />
        </>);
      case 'multiselect':
        if (filterField.options.length === 1) return wrap(<Fixed label={filterField.label} text={filterField.options[0]!.label} />);
        return wrap(<>
          <label htmlFor={id} className={labelCls}>{filterField.label}</label>
          <MultiCombobox id={id} aria-label={filterField.label} value={(draft[filterField.key] ?? '').split(',').filter(Boolean)} onChange={(currentValues) => set(filterField.key, currentValues.join(','))}
            options={filterField.options.map((option) => ({ value: String(option.value), label: option.label }))} placeholder={filterField.placeholder ?? `Select ${filterField.label.toLowerCase()}...`} />
        </>);
      case 'text':
        return wrap(
          <div>
            <label htmlFor={id} className={labelCls}>{filterField.label}</label>
            <Input id={id} className={inputCls} placeholder={filterField.placeholder ?? filterField.label} value={draft[filterField.key] ?? ''} onChange={(event) => set(filterField.key, event.target.value)} />
          </div>
        );
      case 'select': {
        const options = typeof filterField.options === 'function' ? filterField.options(draft) : filterField.options;
        // Only one value fits (one employee in scope, one shift ...): there is nothing to choose, so it is shown as the selected value, not as a dropdown.
        if (options.length === 1) return wrap(<Fixed label={filterField.label} text={options[0]!.label} />);
        return wrap(
          <div>
            <label htmlFor={id} className={labelCls}>{filterField.label}</label>
            <Combobox id={id} value={draft[filterField.key] ?? ''} onChange={(value) => set(filterField.key, value)} options={options.map((option) => ({ value: String(option.value), label: option.label }))}
              placeholder={filterField.placeholder ?? `Select ${filterField.label.toLowerCase()}...`} />
          </div>
        );
      }
      case 'segmented':
        return wrap(
          <div>
            <span className={labelCls}>{filterField.label}</span>
            <div role="radiogroup" aria-label={filterField.label} className="flex overflow-hidden rounded-lg border border-line-filter">
              {filterField.options.map((option, index) => {
                const selected = (draft[filterField.key] ?? '') === String(option.value);
                return (
                  <Button key={option.label} variant="ghost" role="radio" aria-checked={selected} onClick={() => set(filterField.key, String(option.value))}
                    className={cn('h-[34px] flex-1 rounded-none border-0 text-xs font-medium', index > 0 && 'border-l border-line-filter',
                      selected ? 'bg-primary/[0.08] text-primary hover:bg-primary/[0.08] hover:text-primary' : 'text-text-label hover:bg-transparent hover:text-foreground')}>{option.label}</Button>
                );
              })}
            </div>
          </div>
        );
      case 'dateRange':
        return wrap(
          <div>
            <span className={labelCls}>{filterField.label}</span>
            <div className="grid grid-cols-2 gap-3">
              <Input type="date" aria-label={`${filterField.label} from`} className={inputCls} value={draft[filterField.key] ?? ''} onChange={(event) => set(filterField.key, event.target.value)} />
              <Input type="date" aria-label={`${filterField.label} to`} className={inputCls} value={draft[filterField.toKey] ?? ''} onChange={(event) => set(filterField.toKey, event.target.value)} />
            </div>
          </div>
        );
    }
  };

  return (
    <Sheet open={open} onOpenChange={(currentOpen) => { if (currentOpen) { setDraft(values); setFind(''); } onOpenChange(currentOpen); }}>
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
          <FormField type="search" name="find-filter" placeholder="Find a filter" aria-label="Find a filter" value={find} onChange={setFind}
            inputClassName="h-9 rounded-lg border-line-filter bg-surface-find px-3 text-[12.5px] sm:w-full" />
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
      <Button variant="ghost" aria-expanded={open} onClick={() => setOpen((previousOpen) => !previousOpen)} className="h-auto w-full justify-start gap-2 rounded-none border-0 px-0 py-1.5 text-[13px] font-bold hover:bg-transparent">
        <ChevronDown className={cn('size-3 text-text-label transition-transform', !open && '-rotate-90')} />{icon}{title}
      </Button>
      {open && <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-3.5">{children}</div>}
    </section>
  );
}
