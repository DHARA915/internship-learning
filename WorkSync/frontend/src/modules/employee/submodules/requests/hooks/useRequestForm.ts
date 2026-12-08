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
export const duplicateDates = (row: { requested_till: string | null }) => ({
  requested_date: todayIso(), requested_till: row.requested_till && row.requested_till > todayIso() ? row.requested_till : todayIso(),
});

/** Rules every request shares: employee, dates (no past date unless super admin or editing) and description. */
export function validateRequest(requestFormValues: RequestFormValues, superAdmin: boolean, editing: boolean): FormErrors<RequestFormValues> {
  const formErrors: FormErrors<RequestFormValues> = {};
  if (!requestFormValues.employee_id) formErrors.employee_id = 'Employee is required';
  if (!requestFormValues.requested_date) formErrors.requested_date = 'Requested date is required';
  else if (!superAdmin && !editing && requestFormValues.requested_date < todayIso()) formErrors.requested_date = "The requested date can't be in the past";
  if (!requestFormValues.is_permanent && !requestFormValues.requested_till) formErrors.requested_till = 'Requested till is required for a temporary request';
  else if (!requestFormValues.is_permanent && requestFormValues.requested_till < requestFormValues.requested_date) formErrors.requested_till = 'Requested till must be on or after the requested date';
  if (!requestFormValues.description.trim()) formErrors.description = 'Description is required';
  return formErrors;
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
export function useRequestForm<V extends object, Row extends { id: number }>(options: Options<V, Row>) {
  const row = options.target && options.target.mode !== 'create' ? options.target.row : null;
  const editing = options.target?.mode === 'edit';
  const [values, setValues] = useState<V>(options.empty);
  const [errors, setErrors] = useState<FormErrors<V>>({});
  const [busy, setBusy] = useState(false);
  const filledFor = useRef<string | null>(null);
  const { target, empty, fromRow } = options;
  useEffect(() => {
    const key = target ? `${target.mode}-${row?.id ?? ''}` : null;
    if (!key) filledFor.current = null;
    if (!key || filledFor.current === key) return;
    filledFor.current = key;
    setValues(target && target.mode !== 'create' ? fromRow(target.row, target.mode) : empty());
    setErrors({});
  }, [target, row, empty, fromRow]);

  const set = (patch: Partial<V>) => {
    setValues((previousValues) => ({ ...previousValues, ...patch }));
    setErrors((previousErrors) => {
      const next = { ...previousErrors };
      for (const key of Object.keys(patch) as (keyof V)[]) delete next[key];
      return next;
    });
  };

  const submit = async (another: boolean) => {
    const found = options.validate(values, editing);
    setErrors(found);
    if (Object.keys(found).length) return;
    const noun = options.noun.charAt(0).toUpperCase() + options.noun.slice(1);
    setBusy(true);
    try {
      await options.save(values, editing ? row!.id : undefined);
      toast.success(`${noun} ${editing ? 'updated' : 'created'} successfully.`);
      if (another) { setValues(options.empty()); setErrors({}); } else options.onClose();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errors).length) setErrors(err.errors as FormErrors<V>);
      toast.error(err instanceof Error ? err.message : `Could not save the ${options.noun}`);
    } finally {
      setBusy(false);
    }
  };

  return { values, errors, set, submit, busy, row, editing };
}
