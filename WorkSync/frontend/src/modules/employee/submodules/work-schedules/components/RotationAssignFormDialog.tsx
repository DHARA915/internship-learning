import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { ApiError } from '@/services/http/apiError';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { EmployeesField } from '@/components/common/EmployeesField';
import { usePickerEmployees, withWorkInfo } from '@/hooks/queries/employee/usePickerEmployees';
import { useRotationAssignMutations, useRotationOptions } from '@/hooks/queries/employee/useRotationAssigns';
import { CreateConfigItemDialog } from '../../configuration/components/CreateConfigItemDialog';
import { BASED_ON, MONTH_DAYS, ROTATION_CONFIG, WEEKDAYS } from '../constants/rotationAssign.config';
import type { BasedOn, RotationAssign, RotationKind } from '../types/rotationAssign.types';

export type RotationFormTarget = { mode: 'create' } | { mode: 'edit'; row: RotationAssign } | null;

interface Values { employee_ids: string[]; rotation_id: string; start_date: string; based_on: BasedOn; rotate_after_days: string; rotate_every: string }
type Errors = Partial<Record<keyof Values, string>>;

const today = () => new Date().toLocaleDateString('en-CA');
const empty = (): Values => ({ employee_ids: [], rotation_id: '', start_date: today(), based_on: 'after', rotate_after_days: '', rotate_every: '' });
const fromRow = (rotationAssign: RotationAssign): Values => ({
  employee_ids: [String(rotationAssign.employee.id)], rotation_id: String(rotationAssign.rotation.id), start_date: rotationAssign.start_date, based_on: rotationAssign.based_on,
  rotate_after_days: rotationAssign.rotate_after_days ? String(rotationAssign.rotate_after_days) : '', rotate_every: rotationAssign.rotate_every ?? '',
});

function validate(values: Values, editing: boolean, rotationWord: string, superAdmin: boolean, startChanged: boolean): Errors {
  const errors: Errors = {};
  if (!values.employee_ids.length) errors.employee_ids = 'Select at least one employee';
  if (!values.rotation_id) errors.rotation_id = `${rotationWord} is required`;
  if (!values.start_date) errors.start_date = 'Start date is required';
  else if (!superAdmin && (!editing || startChanged) && values.start_date < today()) errors.start_date = "The start date can't be in the past";
  if (values.based_on === 'after') {
    const parsed = Number(values.rotate_after_days);
    if (!values.rotate_after_days) errors.rotate_after_days = 'Enter the number of days';
    else if (!Number.isInteger(parsed) || parsed < 1 || parsed > 365) errors.rotate_after_days = 'Enter a whole number from 1 to 365';
  } else if (!values.rotate_every) errors.rotate_every = values.based_on === 'weekend' ? 'Choose a weekday' : 'Choose a day of the month';
  return errors;
}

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
  const blank = (): Values => ({ ...empty(), employee_ids: lockedEmployee ? [String(lockedEmployee)] : [] });
  const [values, setValues] = useState<Values>(blank);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const filledFor = useRef<string | null>(null);

  useEffect(() => {
    const key = target ? `${target.mode}-${row?.id ?? ''}` : null;
    if (!key) filledFor.current = null;
    if (!key || filledFor.current === key) return;
    filledFor.current = key;
    setValues(row ? fromRow(row) : blank());
    setErrors({});
  }, [target, row]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch: Partial<Values>) => {
    setValues((previousValues) => ({ ...previousValues, ...patch }));
    setErrors((previousErrors) => { const next = { ...previousErrors }; for (const key of Object.keys(patch) as (keyof Values)[]) delete next[key]; return next; });
  };

  const scopedEmployees = usePickerEmployees(open ? (kind === 'shift' ? PERMISSIONS.rotatingShift.create : PERMISSIONS.rotatingWorkType.create) : undefined);
  const employees = useMemo(() => {
    const list = withWorkInfo(options?.employees ?? [], scopedEmployees);
    // The employee being edited stays listed even if they fell out of the options.
    return row && !list.some((employee) => employee.id === row.employee.id) ? [...list, ...withWorkInfo([row.employee], scopedEmployees)] : list;
  }, [options, row, scopedEmployees]);
  const canCreateRotation = can(PERMISSIONS.configTab[rotationConfig.configTab].create);
  const rotationOptions = (options?.rotations ?? []).map((currentRow) => ({ value: String(currentRow.id), label: currentRow.name }));

  const submit = async (another: boolean) => {
    const found = validate(values, editing, rotationConfig.rotationLabel, isSuperAdmin, !!row && values.start_date !== row.start_date);
    setErrors(found);
    if (Object.keys(found).length) return;
    const input = {
      rotation_id: Number(values.rotation_id), start_date: values.start_date, based_on: values.based_on,
      rotate_after_days: values.based_on === 'after' ? Number(values.rotate_after_days) : null,
      rotate_every: values.based_on === 'after' ? null : values.rotate_every,
    };
    setBusy(true);
    try {
      if (row) await update.mutateAsync({ id: row.id, input });
      else {
        const made = await create.mutateAsync({ ...input, employee_ids: values.employee_ids.map(Number) });
        toast.success(made.created > 1 ? `${made.created} ${rotationConfig.noun.toLowerCase()}s created successfully.` : `${rotationConfig.noun} created successfully.`);
        if (made.closed_requests) toast.info(`${made.closed_requests} pending ${rotationConfig.item} request${made.closed_requests === 1 ? ' was' : 's were'} closed, because the rotation replaces ${made.closed_requests === 1 ? 'it' : 'them'}.`, { duration: 8000 });
      }
      if (row) toast.success(`${rotationConfig.noun} updated successfully.`);
      if (another) { setValues(blank()); setErrors({}); } else onClose();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errors).length) setErrors(err.errors as Errors);
      toast.error(err instanceof Error ? err.message : `Could not save the ${rotationConfig.noun.toLowerCase()}`);
    } finally {
      setBusy(false);
    }
  };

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
            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <EmployeesField id="ra-employees" required className="sm:col-span-2" employees={employees} value={values.employee_ids} error={errors.employee_ids} disabled={editing || !!lockedEmployee}
                helperText={editing ? 'The employee can\'t be changed. Delete this assignment to assign someone else.' : undefined}
                onChange={(ids) => set({ employee_ids: editing || lockedEmployee ? values.employee_ids : ids })} />
              <FormField type="select" name="rotation_id" id="ra-rotation" label={rotationConfig.rotationLabel} required placeholder="Select option"
                options={rotationOptions} value={values.rotation_id} error={errors.rotation_id}
                onCreate={canCreateRotation ? () => setCreating(true) : undefined} createLabel={`Create New ${rotationConfig.rotationLabel}`}
                onChange={(value) => set({ rotation_id: value })} />
              <FormField type="date" name="start_date" id="ra-start" label="Start Date" required value={values.start_date} error={errors.start_date} onChange={(value) => set({ start_date: value })} />
              <FormField type="select" name="based_on" id="ra-based" label="Based On" required clearable={false}
                options={BASED_ON} value={values.based_on} error={errors.based_on}
                onChange={(value) => set({ based_on: value as BasedOn, rotate_after_days: '', rotate_every: '' })} />
              {values.based_on === 'after' && (
                <FormField type="number" name="rotate_after_days" id="ra-after" label="Rotate After Day" required placeholder="Number of days"
                  value={values.rotate_after_days} error={errors.rotate_after_days} onChange={(value) => set({ rotate_after_days: value })} />
              )}
              {values.based_on === 'weekend' && (
                <FormField type="select" name="rotate_every" id="ra-weekday" label="Rotate Every" required placeholder="Select weekday"
                  options={WEEKDAYS} value={values.rotate_every} error={errors.rotate_every} onChange={(value) => set({ rotate_every: value })} />
              )}
              {values.based_on === 'monthly' && (
                <FormField type="select" name="rotate_every" id="ra-monthday" label="Rotate Every" required placeholder="Select day of the month"
                  options={MONTH_DAYS} value={values.rotate_every} error={errors.rotate_every} onChange={(value) => set({ rotate_every: value })} />
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>
      <CreateConfigItemDialog type={rotationConfig.configTab} open={creating} onClose={() => setCreating(false)} onCreated={(id) => id && set({ rotation_id: String(id) })} />
    </>
  );
}
