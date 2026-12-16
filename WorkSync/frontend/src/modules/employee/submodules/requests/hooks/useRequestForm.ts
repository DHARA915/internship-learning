import { useEffect, useRef } from 'react';
import { type DefaultValues, type FieldValues, type Resolver, type UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import type { ZodType } from 'zod';
import { setServerErrors } from '@/components/common/form-field';
import { useDraftForm } from '@/hooks/common/useDraftForm';

/** Create, Duplicate (a copy of `row`) or Edit. */
export type RequestFormTarget<Row> = { mode: 'create' } | { mode: 'duplicate' | 'edit'; row: Row } | null;

export const todayIso = () => new Date().toLocaleDateString('en-CA');

/** A duplicate starts today (past dates aren't allowed) and keeps a later "till". */
export const duplicateDates = (row: { requested_till: string | null }) => ({
  requested_date: todayIso(), requested_till: row.requested_till && row.requested_till > todayIso() ? row.requested_till : todayIso(),
});

interface Options<Values extends FieldValues, Row> {
  target: RequestFormTarget<Row>;
  /** The zod schema with this form's rules (built from the current permissions and mode). */
  schema: ZodType<Values, Values>;
  /** Values for a new request, and for a duplicate / edit of `row`. */
  empty: () => Values;
  fromRow: (row: Row, mode: 'duplicate' | 'edit') => Values;
  save: (values: Values, id: number | undefined) => Promise<unknown>;
  /** e.g. "shift request" (toasts). */
  noun: string;
  onClose: () => void;
}

/**
 * A request form on react-hook-form: filled once per open (create / duplicate / edit), validated by the schema, then Save
 * (or Save And Add Another) with the server's field errors shown under their fields.
 */
export function useRequestForm<Values extends FieldValues, Row extends { id: number }>(options: Options<Values, Row>): {
  form: UseFormReturn<Values>; submit: (another: boolean) => Promise<void>; busy: boolean; row: Row | null; editing: boolean;
} {
  const row = options.target && options.target.mode !== 'create' ? options.target.row : null;
  const editing = options.target?.mode === 'edit';
  // A new request keeps what was typed until it is sent; the person it is for (fixed on a profile) is part of the draft's key.
  const lockedPerson = String((options.empty() as { employee_id?: unknown }).employee_id ?? '');
  const form = useDraftForm<Values>(
    { resolver: zodResolver(options.schema) as unknown as Resolver<Values>, defaultValues: options.empty() as DefaultValues<Values> },
    { key: options.target?.mode === 'create' ? `request:${options.noun}:${lockedPerson}` : null },
  );
  const filledFor = useRef<string | null>(null);
  const { target, empty, fromRow } = options;
  const { reset, applyDraft, clearDraft } = form;
  useEffect(() => {
    const key = target ? `${target.mode}-${row?.id ?? ''}` : null;
    if (!key) filledFor.current = null;
    if (!key || filledFor.current === key) return;
    filledFor.current = key;
    reset(target && target.mode !== 'create' ? fromRow(target.row, target.mode) : applyDraft(empty()));
  }, [target, row, empty, fromRow, reset]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (another: boolean) => {
    await form.handleSubmit(async (values) => {
      const noun = options.noun.charAt(0).toUpperCase() + options.noun.slice(1);
      try {
        await options.save(values, editing ? row?.id : undefined);
        toast.success(`${noun} ${editing ? 'updated' : 'created'} successfully.`);
        if (!editing && options.target?.mode === 'create') clearDraft();
        if (another) reset(options.empty()); else options.onClose();
      } catch (error) {
        setServerErrors(error, form.setError);
        toast.error(error instanceof Error ? error.message : `Could not save the ${options.noun}`);
      }
    })();
  };

  return { form, submit, busy: form.formState.isSubmitting, row, editing };
}
