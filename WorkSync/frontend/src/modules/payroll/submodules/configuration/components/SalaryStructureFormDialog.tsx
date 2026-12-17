import { useEffect, useMemo, useRef } from 'react';
import { useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { useSalaryComponents } from '@/hooks/queries/payroll/useSalaryComponents';
import { useSalaryStructure, useSalaryStructureMutations } from '@/hooks/queries/payroll/useSalaryStructures';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { SAMPLE_BASIC, componentAmount, summarizeLines } from '../../../shared/payroll.calculation';
import { structureSchemaFor, type SalaryStructureValues } from '../schemas/salaryStructure.schema';
import { StructurePreview, type PreviewLine } from './StructurePreview';
import type { SalaryComponent } from '../types/salaryComponent.types';
import type { SalaryStructure, SalaryStructureBody } from '../types/salaryStructure.types';

export type SalaryStructureFormTarget = { mode: 'create' } | { mode: 'edit'; row: SalaryStructure } | null;

const EMPTY: SalaryStructureValues = { name: '', description: '', components: [] };
const KIND_LABEL = { allowance: 'Allowance', deduction: 'Deduction' } as const;

/** Create and edit a salary structure: its name, and the allowances and deductions it is made of, each with its own value or an override. The preview works the structure out live. */
export function SalaryStructureFormDialog({ target, onClose }: { target: SalaryStructureFormTarget; onClose: () => void }) {
  const editing = target?.mode === 'edit' ? target.row : null;
  const detail = useSalaryStructure(editing?.id ?? null);
  const components = useSalaryComponents({ active: 'true' }, !!target);
  const mutations = useSalaryStructureMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;

  /** Every component the rows can show: the active ones, plus archived ones this structure already has (they stay while editing). */
  const known = useMemo(() => {
    const byId = new Map<number, Pick<SalaryComponent, 'id' | 'name' | 'kind' | 'calc_type' | 'value' | 'is_active'>>();
    (components.data ?? []).forEach((component) => byId.set(component.id, component));
    (detail.data?.lines ?? []).forEach((line) => { if (!byId.has(line.component_id)) byId.set(line.component_id, { id: line.component_id, name: line.name, kind: line.kind, calc_type: line.calc_type, value: line.value, is_active: line.component_active }); });
    return byId;
  }, [components.data, detail.data]);

  // The schema needs each chosen component's calculation to limit a percent override; the resolver reads the latest through a ref.
  const knownRef = useRef(known);
  useEffect(() => { knownRef.current = known; }, [known]);
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<SalaryStructureValues>({
    resolver: (values, context, options) => zodResolver(structureSchemaFor((componentId) => knownRef.current.get(Number(componentId))?.calc_type))(values, context, options),
    defaultValues: EMPTY,
  }, { key: target?.mode === 'create' ? 'salary-structure' : null });
  const { fields, append, remove } = useFieldArray({ control, name: 'components' });
  const rows = useWatch({ control, name: 'components' });

  useEffect(() => { if (target?.mode === 'create') reset(applyDraft(EMPTY)); }, [target, reset]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const structure = detail.data;
    if (!editing || !structure || structure.id !== editing.id) return;
    reset({
      name: structure.name, description: structure.description ?? '',
      components: structure.lines.map((line) => ({ component_id: String(line.component_id), value_override: line.value_override === null ? '' : String(line.value_override) })),
    });
  }, [editing, detail.data, reset]);

  const preview = useMemo(() => {
    const lines: PreviewLine[] = [];
    (rows ?? []).forEach((row, index) => {
      const component = known.get(Number(row.component_id));
      if (!component) return;
      const typed = row.value_override.trim() === '' ? NaN : Number(row.value_override);
      const value = Number.isNaN(typed) ? component.value : typed;
      lines.push({ key: `${row.component_id}-${index}`, name: component.name, kind: component.kind, calcType: component.calc_type, value, amount: componentAmount(SAMPLE_BASIC, component.calc_type, value), archived: !component.is_active });
    });
    return { lines, totals: summarizeLines(SAMPLE_BASIC, lines) };
  }, [rows, known]);

  if (!target) return null;
  const loading = !!editing && detail.data?.id !== editing.id;

  /** Options of one row: the components not chosen in another row (this row's own choice stays). */
  const optionsFor = (index: number) => {
    const takenElsewhere = new Set((rows ?? []).filter((_row, rowIndex) => rowIndex !== index).map((row) => row.component_id));
    return [...known.values()]
      .filter((component) => !takenElsewhere.has(String(component.id)) && (component.is_active || String(component.id) === rows?.[index]?.component_id))
      .sort((first, second) => first.kind.localeCompare(second.kind) || first.name.localeCompare(second.name))
      .map((component) => ({ label: `${component.name} · ${KIND_LABEL[component.kind]}${component.is_active ? '' : ' (archived)'}`, value: String(component.id) }));
  };

  const submit = handleSubmit((values) => {
    const body: SalaryStructureBody = {
      name: values.name.trim(), description: values.description.trim() || null,
      components: values.components.map((row) => ({ component_id: Number(row.component_id), value_override: row.value_override.trim() === '' ? null : Number(row.value_override) })),
    };
    const done = (message: string) => () => { toast.success(message); if (!editing) clearDraft(); onClose(); };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: done('Salary structure updated.'), onError: fail });
    else mutations.create.mutate(body, { onSuccess: done('Salary structure created.'), onError: fail });
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="lg" title={editing ? 'Update Salary Structure' : 'Create Salary Structure'} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy || loading} onClick={() => void submit()}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      )}>
        <form className="grid gap-4" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <ControlledField control={control} name="name" type="text" id="ss-name" label="Name" required maxLength={100} placeholder="Standard Employee" />
          <ControlledField control={control} name="description" type="textarea" id="ss-description" label="Description" rows={2} maxLength={255} />
          <section aria-label="Components" className="grid gap-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold">Components</h3>
              <Button variant="outline" size="sm" onClick={() => append({ component_id: '', value_override: '' })}><Plus className="size-4" /> Add component</Button>
            </div>
            {fields.length === 0 && <p className="text-sm text-text-soft">No components yet: pay will be basic pay only. Add the allowances and deductions this structure uses.</p>}
            {fields.map((field, index) => {
              const component = known.get(Number(rows?.[index]?.component_id));
              return (
                <div key={field.id} className="grid items-start gap-3 sm:grid-cols-[minmax(0,1fr)_200px_auto]">
                  <ControlledField control={control} name={`components.${index}.component_id`} type="select" id={`ss-component-${index}`} label="Component" required clearable={false} placeholder="Choose a component" options={optionsFor(index)} />
                  <ControlledField control={control} name={`components.${index}.value_override`} type="number" id={`ss-override-${index}`}
                    label={component?.calc_type === 'percent_of_basic' ? 'Override percent' : 'Override amount'} min={0} max={component?.calc_type === 'percent_of_basic' ? 100 : undefined} step={0.01}
                    placeholder={component ? String(component.value) : undefined} />
                  <Button variant="outline" size="icon" className="mt-6" aria-label={`Remove component ${index + 1}`} onClick={() => remove(index)}><Trash2 className="size-4" /></Button>
                </div>
              );
            })}
          </section>
          <StructurePreview basic={SAMPLE_BASIC} lines={preview.lines} totals={preview.totals} />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
