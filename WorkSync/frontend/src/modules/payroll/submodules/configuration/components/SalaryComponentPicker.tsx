import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { describeValue } from '../../../shared/payroll.format';
import { KIND_FILTER_OPTIONS } from '../constants/salaryStructure.options';
import type { SalaryComponentCalcType, SalaryComponentKind } from '../types/salaryComponent.types';

export interface PickableComponent { id: number; name: string; kind: SalaryComponentKind; calc_type: SalaryComponentCalcType; value: number; is_active: boolean }

const GRID = 'grid grid-cols-[28px_minmax(0,1fr)_110px_150px] items-center gap-3 px-3';
const KIND_LABEL = { allowance: 'Allowance', deduction: 'Deduction' } as const;

interface SalaryComponentPickerProps {
  components: PickableComponent[];
  /** The chosen component ids (as text). */
  value: string[];
  onChange: (ids: string[]) => void;
  error?: string;
}

/** The allowances and deductions a structure can use, as a checklist: search by name, filter by type, tick one, "Select all shown" or "Clear". */
export function SalaryComponentPicker({ components, value, onChange, error }: SalaryComponentPickerProps) {
  const [searchText, setSearchText] = useState('');
  const [kind, setKind] = useState('');
  const chosen = useMemo(() => new Set(value), [value]);

  const shown = useMemo(() => {
    const needle = searchText.trim().toLowerCase();
    return components
      .filter((component) => (!kind || component.kind === kind) && (!needle || component.name.toLowerCase().includes(needle)))
      .sort((first, second) => first.kind.localeCompare(second.kind) || first.name.localeCompare(second.name));
  }, [components, searchText, kind]);

  const toggle = (id: string) => onChange(chosen.has(id) ? value.filter((entry) => entry !== id) : [...value, id]);
  const selectShown = () => onChange([...new Set([...value, ...shown.map((component) => String(component.id))])]);

  return (
    <section aria-label="Components" className="grid gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <FormField type="search" name="component-search" value={searchText} onChange={setSearchText} placeholder="Search components" inputClassName="sm:w-56" />
        <FormField type="select" name="component-kind" look="filter" compact clearable={false} aria-label="Type" value={kind} onChange={setKind} options={KIND_FILTER_OPTIONS} className="w-40" />
        <div className="ml-auto flex items-center gap-3 text-sm">
          <Button variant="link" size="sm" onClick={selectShown} disabled={!shown.length}>Select all shown</Button>
          <Button variant="link" size="sm" onClick={() => onChange([])} disabled={!value.length}>Clear</Button>
          <span className="text-text-soft" aria-live="polite">{value.length} selected</span>
        </div>
      </div>
      <div className="max-h-72 overflow-y-auto rounded-md border border-border">
        <div className={`${GRID} sticky top-0 border-b border-border bg-muted py-2 text-xs font-semibold uppercase text-text-soft`}>
          <span /><span>Component</span><span>Type</span><span>Calculation</span>
        </div>
        {shown.length === 0 && <p className="px-3 py-6 text-center text-sm text-text-soft">{components.length ? 'No components match your search.' : 'No allowances or deductions yet. Create them in the Allowances and Deductions tabs first.'}</p>}
        {shown.map((component) => {
          const id = String(component.id);
          return (
            <div key={component.id} className={`${GRID} border-b border-border py-2 text-sm last:border-b-0 ${chosen.has(id) ? 'bg-primary/5' : ''}`}>
              <FormField type="checkbox" name={`component-${id}`} aria-label={`Use ${component.name}`} value={chosen.has(id)} onChange={() => toggle(id)} />
              <span className="truncate font-medium">{component.name}{!component.is_active && <Badge tone="neutral" size="xs" className="ml-2">Archived</Badge>}</span>
              <span><Badge tone={component.kind === 'allowance' ? 'success' : 'danger'} size="xs">{KIND_LABEL[component.kind]}</Badge></span>
              <span className="text-text-soft">{describeValue(component.calc_type, component.value)}</span>
            </div>
          );
        })}
      </div>
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </section>
  );
}
