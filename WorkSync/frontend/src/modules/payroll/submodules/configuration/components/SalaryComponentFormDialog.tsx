import { useEffect } from 'react';
import { useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { useSalaryComponentMutations } from '@/hooks/queries/payroll/useSalaryComponents';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { SAMPLE_BASIC, componentAmount } from '../../../shared/payroll.calculation';
import { formatMoney } from '../../../shared/payroll.format';
import { CALC_OPTIONS, KIND_LABEL, KIND_OPTIONS } from '../constants/salaryComponent.options';
import { salaryComponentSchema, type SalaryComponentValues } from '../schemas/salaryComponent.schema';
import type { SalaryComponent, SalaryComponentBody, SalaryComponentKind } from '../types/salaryComponent.types';

export type SalaryComponentFormTarget = { mode: 'create'; kind: SalaryComponentKind } | { mode: 'edit'; row: SalaryComponent } | null;

const emptyValues = (kind: SalaryComponentKind): SalaryComponentValues => ({ name: '', kind, calc_type: 'fixed', value: '', description: '', is_active: true });

/** What the typed value comes to on a sample basic ("40% of basic = 2,600.00 on a basic of 6,500.00"), once it is a valid number. */
function example(calcType: SalaryComponentValues['calc_type'], value: string) {
  const amount = Number(value);
  if (!value.trim() || Number.isNaN(amount) || amount < 0 || (calcType !== 'fixed' && amount > 100)) return undefined;
  if (calcType === 'percent_of_basic') return `${amount}% of basic = ${formatMoney(componentAmount(SAMPLE_BASIC, calcType, amount))} on a basic of ${formatMoney(SAMPLE_BASIC)}`;
  return `${formatMoney(amount)} every month`;
}

/** Create and edit an allowance or deduction. The type is chosen from the tab you add from and can't change afterwards. */
export function SalaryComponentFormDialog({ target, onClose }: { target: SalaryComponentFormTarget; onClose: () => void }) {
  const { control, handleSubmit, reset, setError, setValue, clearErrors, applyDraft, clearDraft } = useDraftForm<SalaryComponentValues>(
    { resolver: zodResolver(salaryComponentSchema), defaultValues: emptyValues('allowance') }, { key: target?.mode === 'create' ? `salary-component-${target.kind}` : null },
  );
  const [calcType, value] = useWatch({ control, name: ['calc_type', 'value'] });
  const mutations = useSalaryComponentMutations();
  const busy = mutations.create.isPending || mutations.update.isPending;
  const editing = target?.mode === 'edit' ? target.row : null;

  useEffect(() => {
    if (target?.mode === 'create') reset(applyDraft(emptyValues(target.kind)));
    if (target?.mode === 'edit') {
      const { row } = target;
      reset({ name: row.name, kind: row.kind, calc_type: row.calc_type, value: String(row.value), description: row.description ?? '', is_active: row.is_active });
    }
  }, [target, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!target) return null;

  const submit = handleSubmit((values) => {
    const body: SalaryComponentBody = { name: values.name.trim(), kind: values.kind, calc_type: values.calc_type, value: Number(values.value), description: values.description.trim() || null, is_active: values.is_active };
    const done = (message: string) => () => { toast.success(message); if (!editing) clearDraft(); onClose(); };
    const fail = (error: Error) => { setServerErrors(error, setError); toast.error(error.message); };
    if (editing) mutations.update.mutate({ id: editing.id, body }, { onSuccess: done('Saved.'), onError: fail });
    else mutations.create.mutate(body, { onSuccess: done(`${KIND_LABEL[values.kind]} created.`), onError: fail });
  });

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent size="md" title={target.mode === 'edit' ? `Update ${KIND_LABEL[target.row.kind]}` : `Create ${KIND_LABEL[target.kind]}`} footer={(
        <>
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button disabled={busy} onClick={() => void submit()}>{busy ? 'Saving…' : 'Save'}</Button>
        </>
      )}>
        <form className="grid gap-x-6 gap-y-4 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
          <ControlledField control={control} name="name" type="text" id="sc-name" label="Name" required maxLength={100} placeholder="House Rent Allowance" />
          <ControlledField control={control} name="kind" type="select" id="sc-kind" label="Type" required clearable={false} disabled options={KIND_OPTIONS}
            helperText={editing ? "The type can't change after it is created." : 'Set by the tab you added from.'} />
          <ControlledField control={control} name="calc_type" type="select" id="sc-calc" label="Calculation" required clearable={false} options={CALC_OPTIONS}
            onValueChange={() => { setValue('value', ''); clearErrors('value'); }} />
          <ControlledField control={control} name="value" type="number" id="sc-value" label={calcType === 'percent_of_basic' ? 'Percent of Basic Pay' : 'Amount'} required
            min={0} max={calcType === 'fixed' ? undefined : 100} step={0.01} helperText={example(calcType, value)} />
          <ControlledField control={control} name="description" type="textarea" id="sc-description" label="Description" rows={3} maxLength={255} className="sm:col-span-2" />
          <ControlledField control={control} name="is_active" type="switch" id="sc-active" label="Active" className="sm:col-span-2"
            helperText="An inactive one can't be added to new salary structures. The structures that already have it keep it, and so do their payslips." />
          <Button variant="bare" type="submit" className="hidden" />
        </form>
      </DialogContent>
    </Dialog>
  );
}
