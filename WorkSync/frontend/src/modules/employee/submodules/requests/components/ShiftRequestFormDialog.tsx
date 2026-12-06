import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { ApiError } from '@/services/http/apiError';
import { usePermission } from '@/hooks/auth/usePermission';
import { useShiftRequestMutations, useShiftRequestOptions } from '@/hooks/queries/employee/useShiftRequests';
import type { ShiftRequest, ShiftRequestInput, ShiftRequestTabKind } from '../types/shiftRequest.types';
import { personLabel } from './personLabel';

/** Create, Duplicate (a copy of `row`) or Edit. */
export type ShiftRequestFormTarget = { mode: 'create' } | { mode: 'duplicate' | 'edit'; row: ShiftRequest } | null;

interface Values { employee_id: string; shift_id: string; requested_date: string; requested_till: string; is_permanent: boolean; reallocate_to: string; description: string }
type Errors = Partial<Record<keyof Values, string>>;

const today = () => new Date().toLocaleDateString('en-CA');
const empty = (employeeId: number | null): Values => ({
  employee_id: employeeId ? String(employeeId) : '', shift_id: '', requested_date: today(), requested_till: today(),
  is_permanent: false, reallocate_to: '', description: '',
});
const fromRow = (r: ShiftRequest): Values => ({
  employee_id: String(r.employee.id), shift_id: String(r.shift_id), requested_date: r.requested_date, requested_till: r.requested_till ?? r.requested_date,
  is_permanent: r.is_permanent, reallocate_to: r.reallocate ? String(r.reallocate.id) : '', description: r.description,
});

function validate(v: Values, swap: boolean, superAdmin: boolean, editing: boolean): Errors {
  const e: Errors = {};
  if (!v.employee_id) e.employee_id = 'Employee is required';
  if (!v.shift_id) e.shift_id = 'Requesting shift is required';
  if (!v.requested_date) e.requested_date = 'Requested date is required';
  else if (!superAdmin && !editing && v.requested_date < today()) e.requested_date = "The requested date can't be in the past";
  if (!v.is_permanent && !v.requested_till) e.requested_till = 'Requested till is required for a temporary request';
  else if (!v.is_permanent && v.requested_till < v.requested_date) e.requested_till = 'Requested till must be on or after the requested date';
  if (swap && !v.reallocate_to) e.reallocate_to = 'Choose the employee who takes over the shift';
  if (!v.description.trim()) e.description = 'Description is required';
  return e;
}

interface Props { target: ShiftRequestFormTarget; kind: ShiftRequestTabKind; onClose: () => void }

/**
 * Horilla "Create Shift Request" (Employee, Requesting Shift, Requested Date / Till, Description, Permanent Request) and,
 * on Shift Allocations, "Shift Swap Request" with Reallocate Employee (colleagues with the same reporting manager who work the requested shift).
 */
export function ShiftRequestFormDialog({ target, kind, onClose }: Props) {
  const { employeeId: me, isSuperAdmin } = usePermission();
  const { data: options } = useShiftRequestOptions(!!target);
  const { save } = useShiftRequestMutations();
  const row = target && target.mode !== 'create' ? target.row : null;
  const editing = target?.mode === 'edit';
  const swap = row ? !!row.reallocate : kind === 'allocations';

  const [values, setValues] = useState<Values>(() => empty(null));
  const [errors, setErrors] = useState<Errors>({});
  const filledFor = useRef<string | null>(null);
  useEffect(() => {
    const key = target ? `${target.mode}-${row?.id ?? ''}` : null;
    if (!key) filledFor.current = null;
    if (!key || filledFor.current === key) return;
    filledFor.current = key;
    setValues(row ? { ...fromRow(row), ...(target!.mode === 'duplicate' && { requested_date: today(), requested_till: row.is_permanent ? today() : (row.requested_till && row.requested_till > today() ? row.requested_till : today()) }) } : empty(me));
    setErrors({});
  }, [target, row, me]);

  // The employee being edited stays listed even when the picker no longer offers them.
  const employees = useMemo(() => {
    const list = options?.employees ?? [];
    return row && !list.some((e) => e.id === row.employee.id) ? [...list, { ...row.employee, shift_id: row.previous_shift_id }] : list;
  }, [options, row]);
  const employeeOptions = employees.map((e) => ({ value: String(e.id), label: personLabel(e) }));
  const current = employees.find((e) => String(e.id) === values.employee_id);
  const shiftOptions = (options?.shifts ?? []).filter((s) => s.id !== current?.shift_id).map((s) => ({ value: String(s.id), label: s.name }));
  const partnerOptions = (options?.partners ?? [])
    // Same reporting manager (the server checks it too), on the requested shift.
    .filter((p) => !!current?.reporting_manager_id && p.reporting_manager_id === current.reporting_manager_id
      && String(p.shift_id) === values.shift_id && String(p.id) !== values.employee_id)
    .map((p) => ({ value: String(p.id), label: personLabel(p) }));

  const set = (patch: Partial<Values>) => {
    setValues((v) => ({ ...v, ...patch }));
    setErrors((e) => {
      const next = { ...e };
      for (const k of Object.keys(patch) as (keyof Values)[]) delete next[k];
      return next;
    });
  };

  const submit = async (another: boolean) => {
    const found = validate(values, swap, isSuperAdmin, editing);
    setErrors(found);
    if (Object.keys(found).length) return;
    const input: ShiftRequestInput = {
      employee_id: Number(values.employee_id), shift_id: Number(values.shift_id), requested_date: values.requested_date,
      requested_till: values.is_permanent ? null : values.requested_till, is_permanent: values.is_permanent,
      reallocate_to: swap && values.reallocate_to ? Number(values.reallocate_to) : null, description: values.description.trim(),
    };
    try {
      await save.mutateAsync({ id: editing ? row!.id : undefined, input });
      toast.success(editing ? 'Shift request updated successfully.' : 'Shift request created successfully.');
      if (another) { setValues(empty(me)); setErrors({}); } else onClose();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errors).length) setErrors(err.errors as Errors);
      toast.error(err instanceof Error ? err.message : 'Could not save the shift request');
    }
  };

  const busy = save.isPending;
  const title = editing ? (swap ? 'Edit Shift Swap Request' : 'Edit Shift Request') : target?.mode === 'duplicate' ? 'Duplicate Shift Request' : swap ? 'Shift Swap Request' : 'Create Shift Request';
  const footer = (
    <>
      {target?.mode === 'create' && <Button variant="soft" disabled={busy} onClick={() => void submit(true)}>Save And Add Another</Button>}
      <Button disabled={busy} onClick={() => void submit(false)}>{busy ? 'Saving…' : 'Save'}</Button>
    </>
  );
  return (
    <Dialog open={!!target} onOpenChange={(o) => !o && !busy && onClose()}>
      {target && (
        <DialogContent size="md" title={title} footer={footer}>
          <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
            <FormField type="select" name="employee_id" id="sr-employee" label="Employee" required placeholder="---Choose Employee---"
              options={employeeOptions} value={values.employee_id} error={errors.employee_id}
              onChange={(v) => set({ employee_id: v, shift_id: '', reallocate_to: '' })} />
            <FormField type="select" name="shift_id" id="sr-shift" label="Requesting Shift" required placeholder="Select option"
              options={shiftOptions} value={values.shift_id} error={errors.shift_id} onChange={(v) => set({ shift_id: v, reallocate_to: '' })} />
            <FormField type="date" name="requested_date" id="sr-date" label="Requested Date" required value={values.requested_date}
              onChange={(v) => set({ requested_date: v })} error={errors.requested_date} />
            {swap && (
              <FormField type="select" name="reallocate_to" id="sr-partner" label="Reallocate Employee" required
                placeholder={!values.shift_id ? 'Choose the requesting shift first'
                  : partnerOptions.length ? '---Choose Employee---' : 'No colleague with the same manager works this shift'}
                options={partnerOptions} value={values.reallocate_to} error={errors.reallocate_to} onChange={(v) => set({ reallocate_to: v })} />
            )}
            {!values.is_permanent && (
              <FormField type="date" name="requested_till" id="sr-till" label="Requested Till" required value={values.requested_till}
                onChange={(v) => set({ requested_till: v })} error={errors.requested_till} />
            )}
            <div className="sm:col-span-2">
              <FormField type="textarea" name="description" id="sr-description" label="Description" required rows={3} maxLength={255}
                placeholder="Description" value={values.description} onChange={(v) => set({ description: v })} error={errors.description} />
            </div>
            {!swap && (
              <FormField type="switch" name="is_permanent" id="sr-permanent" label="Permanent Request" value={values.is_permanent}
                onChange={(v) => set({ is_permanent: v, requested_till: values.requested_till || values.requested_date })} />
            )}
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
