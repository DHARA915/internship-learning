import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { ApiError } from '@/services/http/apiError';

/** Create, Duplicate (a copy of `row`) or Edit. */
export type RequestFormTarget<Row> = { mode: 'create' } | { mode: 'duplicate' | 'edit'; row: Row } | null;
/** The fields every request form has. */
export interface RequestFormValues { employee_id: string; requested_date: string; requested_till: string; is_permanent: boolean; description: string }
export type FormErrors<V> = Partial<Record<keyof V, string>>;

export const todayIso = () => new Date().toLocaleDateString('en-CA');

/** A duplicate starts today (past dates aren't allowed) and keeps a later "till". */
export const duplicateDates = (r: { requested_till: string | null }) => ({
  requested_date: todayIso(), requested_till: r.requested_till && r.requested_till > todayIso() ? r.requested_till : todayIso(),
});

/** Rules every request shares: employee, dates (no past date unless super admin or editing) and description. */
export function validateRequest(v: RequestFormValues, superAdmin: boolean, editing: boolean): FormErrors<RequestFormValues> {
  const e: FormErrors<RequestFormValues> = {};
  if (!v.employee_id) e.employee_id = 'Employee is required';
  if (!v.requested_date) e.requested_date = 'Requested date is required';
  else if (!superAdmin && !editing && v.requested_date < todayIso()) e.requested_date = "The requested date can't be in the past";
  if (!v.is_permanent && !v.requested_till) e.requested_till = 'Requested till is required for a temporary request';
  else if (!v.is_permanent && v.requested_till < v.requested_date) e.requested_till = 'Requested till must be on or after the requested date';
  if (!v.description.trim()) e.description = 'Description is required';
  return e;
}

interface Options<V, Row> {
  target: RequestFormTarget<Row>;
  /** Values for a new request, and for a duplicate / edit of `row`. */
  empty: () => V;
  fromRow: (row: Row, mode: 'duplicate' | 'edit') => V;
  validate: (values: V, editing: boolean) => FormErrors<V>;
  save: (values: V, id: number | undefined) => Promise<unknown>;
  /** e.g. "shift request" (toasts). */
  noun: string;
  onClose: () => void;
}

/**
 * A request form's values and errors: filled once per open (create / duplicate / edit), field errors cleared as they
 * change, then Save (or Save And Add Another) with the server's field errors shown under their fields.
 */
export function useRequestForm<V extends object, Row extends { id: number }>(o: Options<V, Row>) {
  const row = o.target && o.target.mode !== 'create' ? o.target.row : null;
  const editing = o.target?.mode === 'edit';
  const [values, setValues] = useState<V>(o.empty);
  const [errors, setErrors] = useState<FormErrors<V>>({});
  const [busy, setBusy] = useState(false);
  const filledFor = useRef<string | null>(null);
  const { target, empty, fromRow } = o;
  useEffect(() => {
    const key = target ? `${target.mode}-${row?.id ?? ''}` : null;
    if (!key) filledFor.current = null;
    if (!key || filledFor.current === key) return;
    filledFor.current = key;
    setValues(target && target.mode !== 'create' ? fromRow(target.row, target.mode) : empty());
    setErrors({});
  }, [target, row, empty, fromRow]);

  const set = (patch: Partial<V>) => {
    setValues((v) => ({ ...v, ...patch }));
    setErrors((e) => {
      const next = { ...e };
      for (const k of Object.keys(patch) as (keyof V)[]) delete next[k];
      return next;
    });
  };

  const submit = async (another: boolean) => {
    const found = o.validate(values, editing);
    setErrors(found);
    if (Object.keys(found).length) return;
    const noun = o.noun.charAt(0).toUpperCase() + o.noun.slice(1);
    setBusy(true);
    try {
      await o.save(values, editing ? row!.id : undefined);
      toast.success(`${noun} ${editing ? 'updated' : 'created'} successfully.`);
      if (another) { setValues(o.empty()); setErrors({}); } else o.onClose();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errors).length) setErrors(err.errors as FormErrors<V>);
      toast.error(err instanceof Error ? err.message : `Could not save the ${o.noun}`);
    } finally {
      setBusy(false);
    }
  };

  return { values, errors, set, submit, busy, row, editing };
}
