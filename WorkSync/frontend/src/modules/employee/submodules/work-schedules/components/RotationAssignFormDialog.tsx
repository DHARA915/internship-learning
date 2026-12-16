import { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useWatch, type Resolver } from 'react-hook-form';
import { useDraftForm } from '@/hooks/common/useDraftForm';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ControlledField, setServerErrors } from '@/components/common/form-field';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { EmployeesField } from '@/components/common/EmployeesField';
import { usePickerEmployees, withWorkInfo } from '@/hooks/queries/employee/usePickerEmployees';
import { useRotationAssignMutations, useRotationOptions } from '@/hooks/queries/employee/useRotationAssigns';
import { CreateConfigItemDialog } from '../../configuration/components/CreateConfigItemDialog';
import { BASED_ON, MONTH_DAYS, ROTATION_CONFIG, WEEKDAYS } from '../constants/rotationAssign.config';
import { rotationAssignSchema, type RotationAssignValues, type RotationRules } from '../schemas/workSchedule.schema';
import type { RotationAssign, RotationKind } from '../types/rotationAssign.types';

export type RotationFormTarget = { mode: 'create' } | { mode: 'edit'; row: RotationAssign } | null;

const today = () => new Date().toLocaleDateString('en-CA');
const empty = (): RotationAssignValues => ({ employee_ids: [], rotation_id: '', start_date: today(), based_on: 'after', rotate_after_days: '', rotate_every: '' });
const fromRow = (rotationAssign: RotationAssign): RotationAssignValues => ({
  employee_ids: [String(rotationAssign.employee.id)], rotation_id: String(rotationAssign.rotation.id), start_date: rotationAssign.start_date, based_on: rotationAssign.based_on,
  rotate_after_days: rotationAssign.rotate_after_days ? String(rotationAssign.rotate_after_days) : '', rotate_every: rotationAssign.rotate_every ?? '',
});

interface Props { kind: RotationKind; target: RotationFormTarget; /** A new assignment is for this employee (their profile). */ lockedEmployee?: number; onClose: () => void }

/**
 * Horilla "Assign Rotating Shift" / "Assign Rotating Work Type": Employees, the rotation (with "Create Rotating …" at the end of
 * the list), Start Date and Based On with the one field that goes with it. Server messages show under their field.
 */
export function RotationAssignFormDialog({ kind, target, lockedEmployee, onClose }: Props) {
  const rotationConfig = ROTATION_CONFIG[kind];
  const { can, isSuperAdmin } = usePermission();
  const open = !!target;
  const row = target?.mode === 'edit' ? target.row : null;
  const editing = !!row;
  const { data: options } = useRotationOptions(kind, open);
  const { create, update } = useRotationAssignMutations(kind);
  const blank = (): RotationAssignValues => ({ ...empty(), employee_ids: lockedEmployee ? [String(lockedEmployee)] : [] });
  const [creating, setCreating] = useState(false);
  // The rules depend on the mode and the assignment's own start date, so the resolver reads the latest ones when the form is validated.
  const rules = useRef<RotationRules>({ editing: false, rotationWord: rotationConfig.rotationLabel, superAdmin: isSuperAdmin, currentStartDate: null });
  const resolver: Resolver<RotationAssignValues> = (formValues, context, resolverOptions) => zodResolver(rotationAssignSchema(rules.current))(formValues, context, resolverOptions);
  const { control, handleSubmit, reset, setError, setValue, applyDraft, clearDraft, formState: { isSubmitting: busy } } = useDraftForm<RotationAssignValues>({ resolver, defaultValues: blank() }, { key: target && !row ? `rotation-assign:${kind}:${lockedEmployee ?? 'any'}` : null });
  const basedOn = useWatch({ control, name: 'based_on' });
  const filledFor = useRef<string | null>(null);

  useEffect(() => {
    rules.current = { editing, rotationWord: rotationConfig.rotationLabel, superAdmin: isSuperAdmin, currentStartDate: row?.start_date ?? null };
  }, [editing, rotationConfig.rotationLabel, isSuperAdmin, row]);
  useEffect(() => {
    const key = target ? `${target.mode}-${row?.id ?? ''}` : null;
    if (!key) filledFor.current = null;
    if (!key || filledFor.current === key) return;
    filledFor.current = key;
    reset(row ? fromRow(row) : applyDraft(blank()));
  }, [target, row]); // eslint-disable-line react-hooks/exhaustive-deps

  const scopedEmployees = usePickerEmployees(open ? (kind === 'shift' ? PERMISSIONS.rotatingShift.create : PERMISSIONS.rotatingWorkType.create) : undefined);
  const employees = useMemo(() => {
    const list = withWorkInfo(options?.employees ?? [], scopedEmployees);
    // The employee being edited stays listed even if they fell out of the options.
    return row && !list.some((employee) => employee.id === row.employee.id) ? [...list, ...withWorkInfo([row.employee], scopedEmployees)] : list;
  }, [options, row, scopedEmployees]);
  const canCreateRotation = can(PERMISSIONS.configTab[rotationConfig.configTab].create);
  const rotationOptions = (options?.rotations ?? []).map((currentRow) => ({ value: String(currentRow.id), label: currentRow.name }));

  const submit = (another: boolean) => handleSubmit(async (values) => {
    const input = {
      rotation_id: Number(values.rotation_id), start_date: values.start_date, based_on: values.based_on,
      rotate_after_days: values.based_on === 'after' ? Number(values.rotate_after_days) : null,
      rotate_every: values.based_on === 'after' ? null : values.rotate_every,
    };
    try {
      if (row) await update.mutateAsync({ id: row.id, input });
      else {
        const made = await create.mutateAsync({ ...input, employee_ids: values.employee_ids.map(Number) });
        toast.success(made.created > 1 ? `${made.created} ${rotationConfig.noun.toLowerCase()}s created successfully.` : `${rotationConfig.noun} created successfully.`);
        if (made.closed_requests) toast.info(`${made.closed_requests} pending ${rotationConfig.item} request${made.closed_requests === 1 ? ' was' : 's were'} closed, because the rotation replaces ${made.closed_requests === 1 ? 'it' : 'them'}.`, { duration: 8000 });
      }
      if (row) toast.success(`${rotationConfig.noun} updated successfully.`);
      if (!row) clearDraft();
      if (another) reset(blank()); else onClose();
    } catch (error) {
      setServerErrors(error, setError);
      toast.error(error instanceof Error ? error.message : `Could not save the ${rotationConfig.noun.toLowerCase()}`);
    }
  })();

  const footer = (
    <>
      {!editing && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
      <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
    </>
  );

  return (
    <>
      <Dialog open={open} onOpenChange={(currentOpen) => !currentOpen && !busy && onClose()}>
        {open && (
          <DialogContent size="md" title={editing ? `Edit ${rotationConfig.noun}` : `Assign ${rotationConfig.rotationLabel}`} footer={footer}>
            <form className="grid gap-x-6 gap-y-4 sm:grid-cols-2" noValidate onSubmit={(event) => { event.preventDefault(); void submit(false); }}>
              <Controller control={control} name="employee_ids" render={({ field, fieldState }) => (
                <EmployeesField id="ra-employees" required className="sm:col-span-2" employees={employees} value={field.value} error={fieldState.error?.message} disabled={editing || !!lockedEmployee}
                  helperText={editing ? 'The employee can\'t be changed. Delete this assignment to assign someone else.' : undefined}
                  onChange={(ids) => field.onChange(editing || lockedEmployee ? field.value : ids)} />
              )} />
              <ControlledField control={control} name="rotation_id" type="select" id="ra-rotation" label={rotationConfig.rotationLabel} required placeholder="Select option"
                options={rotationOptions} onCreate={canCreateRotation ? () => setCreating(true) : undefined} createLabel={`Create New ${rotationConfig.rotationLabel}`} />
              <ControlledField control={control} name="start_date" type="date" id="ra-start" label="Start Date" required />
              <ControlledField control={control} name="based_on" type="select" id="ra-based" label="Based On" required clearable={false} options={BASED_ON}
                onValueChange={() => { setValue('rotate_after_days', ''); setValue('rotate_every', ''); }} />
              {basedOn === 'after' && <ControlledField control={control} name="rotate_after_days" type="number" id="ra-after" label="Rotate After Day" required placeholder="Number of days" />}
              {basedOn === 'weekend' && <ControlledField control={control} name="rotate_every" type="select" id="ra-weekday" label="Rotate Every" required placeholder="Select weekday" options={WEEKDAYS} />}
              {basedOn === 'monthly' && <ControlledField control={control} name="rotate_every" type="select" id="ra-monthday" label="Rotate Every" required placeholder="Select day of the month" options={MONTH_DAYS} />}
              <Button variant="bare" type="submit" className="hidden" />
            </form>
          </DialogContent>
        )}
      </Dialog>
      <CreateConfigItemDialog type={rotationConfig.configTab} open={creating} onClose={() => setCreating(false)} onCreated={(id) => id && setValue('rotation_id', String(id), { shouldValidate: true })} />
    </>
  );
}
