import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { SettingsFormDialog, type SettingsValues } from '@/components/common/settings-list';
import { ApiError } from '@/services/http/apiError';
import { PERMISSIONS, usePermission } from '@/hooks/auth/usePermission';
import { useEmployeeLookups } from '@/hooks/queries/employee/useEmployees';
import { useConfigurationMutations } from '@/hooks/queries/employee/useConfiguration';
import { useRotationAssignMutations, useRotationOptions } from '@/hooks/queries/employee/useRotationAssigns';
import { CONFIG, toBody, toFormValues, type ConfigOptions } from '../../configuration/constants/configuration.config';
import { personLabel } from '../../requests/components/personLabel';
import { BASED_ON, CREATE_ROTATION, MONTH_DAYS, ROTATION_CONFIG, WEEKDAYS } from '../constants/rotationAssign.config';
import type { BasedOn, RotationAssign, RotationKind } from '../types/rotationAssign.types';

export type RotationFormTarget = { mode: 'create' } | { mode: 'edit'; row: RotationAssign } | null;

interface Values { employee_ids: string[]; rotation_id: string; start_date: string; based_on: BasedOn; rotate_after_days: string; rotate_every: string }
type Errors = Partial<Record<keyof Values, string>>;

const today = () => new Date().toLocaleDateString('en-CA');
const empty = (): Values => ({ employee_ids: [], rotation_id: '', start_date: today(), based_on: 'after', rotate_after_days: '', rotate_every: '' });
const fromRow = (r: RotationAssign): Values => ({
  employee_ids: [String(r.employee.id)], rotation_id: String(r.rotation.id), start_date: r.start_date, based_on: r.based_on,
  rotate_after_days: r.rotate_after_days ? String(r.rotate_after_days) : '', rotate_every: r.rotate_every ?? '',
});

function validate(v: Values, editing: boolean, rotationWord: string, superAdmin: boolean, startChanged: boolean): Errors {
  const e: Errors = {};
  if (!v.employee_ids.length) e.employee_ids = 'Select at least one employee';
  if (!v.rotation_id) e.rotation_id = `${rotationWord} is required`;
  if (!v.start_date) e.start_date = 'Start date is required';
  else if (!superAdmin && (!editing || startChanged) && v.start_date < today()) e.start_date = "The start date can't be in the past";
  if (v.based_on === 'after') {
    const n = Number(v.rotate_after_days);
    if (!v.rotate_after_days) e.rotate_after_days = 'Enter the number of days';
    else if (!Number.isInteger(n) || n < 1 || n > 365) e.rotate_after_days = 'Enter a whole number from 1 to 365';
  } else if (!v.rotate_every) e.rotate_every = v.based_on === 'weekend' ? 'Choose a weekday' : 'Choose a day of the month';
  return e;
}

interface Props { kind: RotationKind; target: RotationFormTarget; /** A new assignment is for this employee (their profile). */ lockedEmployee?: number; onClose: () => void }

/**
 * Horilla "Assign Rotating Shift" / "Assign Rotating Work Type": Employees, the rotation (with "Create Rotating …" at the end of
 * the list), Start Date and Based On with the one field that goes with it. Server messages show under their field.
 */
export function RotationAssignFormDialog({ kind, target, lockedEmployee, onClose }: Props) {
  const c = ROTATION_CONFIG[kind];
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
    setValues((v) => ({ ...v, ...patch }));
    setErrors((e) => { const next = { ...e }; for (const k of Object.keys(patch) as (keyof Values)[]) delete next[k]; return next; });
  };

  const employeeOptions = useMemo(() => {
    const list = (options?.employees ?? []).map((e) => ({ value: String(e.id), label: personLabel(e) }));
    // The employee being edited stays listed even if they fell out of the options.
    return row && !list.some((o) => o.value === String(row.employee.id)) ? [...list, { value: String(row.employee.id), label: personLabel(row.employee) }] : list;
  }, [options, row]);
  const canCreateRotation = can(PERMISSIONS.configTab[c.configTab].create);
  const rotationOptions = [
    ...(options?.rotations ?? []).map((r) => ({ value: String(r.id), label: r.name })),
    ...(canCreateRotation ? [{ value: CREATE_ROTATION, label: `Create ${c.rotationLabel}` }] : []),
  ];

  const submit = async (another: boolean) => {
    const found = validate(values, editing, c.rotationLabel, isSuperAdmin, !!row && values.start_date !== row.start_date);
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
        toast.success(made.created > 1 ? `${made.created} ${c.noun.toLowerCase()}s created successfully.` : `${c.noun} created successfully.`);
      }
      if (row) toast.success(`${c.noun} updated successfully.`);
      if (another) { setValues(blank()); setErrors({}); } else onClose();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errors).length) setErrors(err.errors as Errors);
      toast.error(err instanceof Error ? err.message : `Could not save the ${c.noun.toLowerCase()}`);
    } finally {
      setBusy(false);
    }
  };

  // "Create Rotating Shift": the Configuration window, then the new one is picked.
  const cfg = CONFIG[c.configTab];
  const { data: lookups } = useEmployeeLookups();
  const configMutations = useConfigurationMutations(c.configTab);
  const configFields = useMemo(() => {
    const o: ConfigOptions = {
      shifts: (lookups?.shifts ?? []).map((s) => ({ value: String(s.id), label: s.name })),
      workTypes: (lookups?.workTypes ?? []).map((w) => ({ value: String(w.id), label: w.name })),
    };
    return cfg.fields(o, false);
  }, [cfg, lookups]);
  const createRotation = async (v: SettingsValues) => {
    const made = (await configMutations.create.mutateAsync(toBody(configFields, v))) as { id?: number } | undefined;
    toast.success(`${cfg.noun} created successfully.`);
    if (made?.id) set({ rotation_id: String(made.id) });
  };

  const footer = (
    <>
      {!editing && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
      <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
    </>
  );

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && !busy && onClose()}>
        {open && (
          <DialogContent size="md" title={editing ? `Edit ${c.noun}` : `Assign ${c.rotationLabel}`} footer={footer}>
            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
              <FormField type="multiselect" name="employee_ids" id="ra-employees" label="Employees" required placeholder="Search employees" className="sm:col-span-2"
                options={employeeOptions} value={values.employee_ids} onChange={(v) => set({ employee_ids: editing || lockedEmployee ? values.employee_ids : v })}
                error={errors.employee_ids} disabled={editing || !!lockedEmployee}
                helperText={editing ? 'The employee can\'t be changed. Delete this assignment to assign someone else.' : undefined} />
              <FormField type="select" name="rotation_id" id="ra-rotation" label={c.rotationLabel} required placeholder="Select option"
                options={rotationOptions} value={values.rotation_id} error={errors.rotation_id}
                onChange={(v) => (v === CREATE_ROTATION ? setCreating(true) : set({ rotation_id: v }))} />
              <FormField type="date" name="start_date" id="ra-start" label="Start Date" required value={values.start_date} error={errors.start_date} onChange={(v) => set({ start_date: v })} />
              <FormField type="select" name="based_on" id="ra-based" label="Based On" required clearable={false}
                options={BASED_ON} value={values.based_on} error={errors.based_on}
                onChange={(v) => set({ based_on: v as BasedOn, rotate_after_days: '', rotate_every: '' })} />
              {values.based_on === 'after' && (
                <FormField type="number" name="rotate_after_days" id="ra-after" label="Rotate After Day" required placeholder="Number of days"
                  value={values.rotate_after_days} error={errors.rotate_after_days} onChange={(v) => set({ rotate_after_days: v })} />
              )}
              {values.based_on === 'weekend' && (
                <FormField type="select" name="rotate_every" id="ra-weekday" label="Rotate Every" required placeholder="Select weekday"
                  options={WEEKDAYS} value={values.rotate_every} error={errors.rotate_every} onChange={(v) => set({ rotate_every: v })} />
              )}
              {values.based_on === 'monthly' && (
                <FormField type="select" name="rotate_every" id="ra-monthday" label="Rotate Every" required placeholder="Select day of the month"
                  options={MONTH_DAYS} value={values.rotate_every} error={errors.rotate_every} onChange={(v) => set({ rotate_every: v })} />
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>
      <SettingsFormDialog
        open={creating} onClose={() => setCreating(false)} resetKey="ra-create" title={`Create ${cfg.formNoun ?? cfg.noun}`}
        fields={configFields} steps={cfg.steps} idPrefix="ra-cfg" initialValues={toFormValues(configFields)} onSubmit={createRotation} />
    </>
  );
}
