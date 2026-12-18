import { useEffect, useMemo } from 'react';
import { useDebounce } from '@/hooks/common/useDebounce';
import { Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { useSalaryComponents } from '@/hooks/queries/payroll/useSalaryComponents';
import { useCtcPreview, useSalaryStructure, useSalaryStructureMutations } from '@/hooks/queries/payroll/useSalaryStructures';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { BreakupPanel } from '../../../shared/BreakupPanel';
import { PAY_TYPE_OPTIONS } from '../constants/salaryStructure.options';
import { salaryStructureSchema, type SalaryStructureValues } from '../schemas/salaryStructure.schema';
import { SalaryComponentPicker, type PickableComponent } from './SalaryComponentPicker';
import type { SalaryStructure, SalaryStructureBody } from '../types/salaryStructure.types';

export type SalaryStructureFormTarget = { mode: 'create' } | { mode: 'edit'; row: SalaryStructure } | null;

const EMPTY: SalaryStructureValues = { name: '', pay_type: 'monthly', basic_percent: '50', sample_annual_ctc: '600000', component_ids: [], is_active: true, description: '' };

/** What turning Active off means for this structure: contracts that use it keep it, new ones can't choose it. */
const inactiveNote = (contracts: number) => (contracts > 0
  ? `Used by ${contracts} ${contracts === 1 ? 'contract' : 'contracts'}. They keep this structure and their payslips still use it. It just can't be chosen for new contracts.`
  : "Not used by any contract yet. It won't be offered when you choose a structure for a contract.");

/** Create and edit a salary structure: its name, the allowances and deductions it uses (ticked from a searchable list) and a description. */
export function SalaryStructureFormDialog({ target, onClose }: { target: SalaryStructureFormTarget; onClose: () => void }) {
  const editing = target?.mode === 'edit' ? target.row : null;
  const detail = useSalaryStructure(editing?.id ?? null);
  const components = useSalaryComponents({ active: 'true' }, !!target);
  const mutations = useSalaryStructureMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const { control, handleSubmit, reset, setError, applyDraft, clearDraft } = useDraftForm<SalaryStructureValues>(
    { resolver: zodResolver(salaryStructureSchema), defaultValues: EMPTY }, { key: target?.mode === 'create' ? 'salary-structure' : null },
  );

  const [isActive, payType, basicPercent, componentIds, sampleCtc] = useWatch({ control, name: ['is_active', 'pay_type', 'basic_percent', 'component_ids', 'sample_annual_ctc'] });
  const monthly = payType === 'monthly';
  const usedByContracts = (detail.data?.used_in ?? []).reduce((total, use) => total + use.count, 0);

  /** What the list offers: the active components, plus archived ones this structure already has (they stay while editing). */
  const choices = useMemo(() => {
    const byId = new Map<number, PickableComponent>();
    (components.data ?? []).forEach((component) => byId.set(component.id, component));
    (detail.data?.lines ?? []).forEach((line) => {
      if (!byId.has(line.component_id)) byId.set(line.component_id, { id: line.component_id, name: line.name, kind: line.kind, calc_type: line.calc_type, value: line.value, is_active: line.component_active });
    });
    // An hourly wage has no CTC to take a share of: employer contributions and "% of CTC" components are not offered.
    return [...byId.values()].filter((component) => monthly || (component.kind !== 'employer_contribution' && component.calc_type !== 'percent_of_ctc'));
  }, [components.data, detail.data, monthly]);

  const previewBody = useDebounce(useMemo(() => {
    const annual = Number(sampleCtc);
    const percent = Number(basicPercent);
    return monthly && annual > 0 && percent > 0 && percent <= 100 ? { annual_ctc: annual, basic_percent: percent, component_ids: componentIds.map(Number) } : null;
  }, [monthly, sampleCtc, basicPercent, componentIds]), 400);
  const preview = useCtcPreview(previewBody);

  useEffect(() => { if (target?.mode === 'create') reset(applyDraft(EMPTY)); }, [target, reset]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const structure = detail.data;
    if (!editing || !structure || structure.id !== editing.id) return;
    reset({ name: structure.name, pay_type: structure.pay_type, basic_percent: structure.basic_percent === null ? '' : String(structure.basic_percent), sample_annual_ctc: '600000', component_ids: structure.lines.map((line) => String(line.component_id)), is_active: structure.is_active, description: structure.description ?? '' });
  }, [editing, detail.data, reset]);

  if (!target) return null;
  const loading = !!editing && detail.data?.id !== editing.id;

  const submit = handleSubmit((values) => {
    const body: SalaryStructureBody = { name: values.name.trim(), pay_type: values.pay_type, basic_percent: values.pay_type === 'monthly' ? Number(values.basic_percent) : null, description: values.description.trim() || null, is_active: values.is_active, component_ids: values.component_ids.map(Number) };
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
          <div className="grid gap-4 sm:grid-cols-2">
            <ControlledField control={control} name="pay_type" type="select" id="ss-pay-type" label="Pay Type" required clearable={false} options={PAY_TYPE_OPTIONS}
              helperText={monthly ? 'The monthly CTC is split by this structure.' : 'Pay is the hours worked × the hourly wage; these components apply to it.'} />
            {monthly && <ControlledField control={control} name="basic_percent" type="number" id="ss-basic-percent" label="Basic (% of monthly CTC)" required min={0} max={100} step={0.01} />}
          </div>
          <div className="grid gap-1.5">
            <h3 className="text-sm font-semibold">Components</h3>
            <Controller control={control} name="component_ids" render={({ field, fieldState }) => (
              <SalaryComponentPicker components={choices} value={field.value} onChange={field.onChange} error={fieldState.error?.message} />
            )} />
          </div>
          {monthly && (
            <div className="grid gap-2">
              <h3 className="text-sm font-semibold">Try it with an annual CTC</h3>
              <ControlledField control={control} name="sample_annual_ctc" type="number" id="ss-sample-ctc" label="Annual CTC (example only, not saved)" min={0} step={1} className="sm:w-64" />
              <BreakupPanel breakup={preview.data} loading={preview.isFetching} />
            </div>
          )}
          <ControlledField control={control} name="description" type="textarea" id="ss-description" label="Description" rows={3} maxLength={255} />
          <div className="grid gap-1.5">
            <ControlledField control={control} name="is_active" type="switch" id="ss-active" label="Active" />
            {!isActive && <p role="status" className="text-xs text-warning">{inactiveNote(usedByContracts)}</p>}
          </div>
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
