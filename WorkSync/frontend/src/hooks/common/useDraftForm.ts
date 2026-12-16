import { useEffect, useMemo, useRef } from 'react';
import { useForm, type FieldValues, type UseFormProps, type UseFormReturn } from 'react-hook-form';
import { clearDraft as removeDraft, readDraft, writeDraft } from '@/utils/formDraft';

const SAVE_DELAY_MS = 300;

interface DraftOptions<Values extends FieldValues> {
  /** Names the draft (form + whatever it is opened for, e.g. `interview:candidate-7`). `null` = no draft at all: editing a record, or a form that must never be remembered. */
  key: string | null;
  /** Fields never kept: passwords, uploaded files, anything sensitive. */
  omit?: readonly (keyof Values & string)[];
}

export type DraftForm<Values extends FieldValues> = UseFormReturn<Values> & {
  /** For a form that is reset when it opens: `reset(applyDraft(values))` starts from `values` with the saved draft on top (nothing is added while `key` is null). */
  applyDraft: (values: Values) => Values;
  /** Throws the draft away: call it when the form was saved. */
  clearDraft: () => void;
  /** Values the form is given after it opened (from a query, say) count as the untouched form, not as something the person typed. */
  rebase: (values: Partial<Values>) => void;
};

/**
 * `useForm` for a Create form that remembers what was typed until it is saved (see `utils/formDraft.ts`). Same arguments as `useForm` plus the draft options; with
 * `key: null` it behaves exactly like `useForm`. The draft is restored silently when the form opens, saved a moment after each change, kept when the form is closed
 * in any way, and removed by `clearDraft()` after a successful save.
 */
export function useDraftForm<Values extends FieldValues>(props: UseFormProps<Values>, { key, omit = [] }: DraftOptions<Values>): DraftForm<Values> {
  const baseline = typeof props.defaultValues === 'object' && props.defaultValues ? (props.defaultValues as Record<string, unknown>) : null;
  const baselineRef = useRef<Record<string, unknown> | null>(baseline);
  const optionsRef = useRef({ key, omit });
  optionsRef.current = { key, omit };
  const clearedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // The draft is read once, when the form is created, so the first render already shows it.
  const restored = useMemo(() => (key && baseline ? readDraft(key, baseline, omit) : null), []); // eslint-disable-line react-hooks/exhaustive-deps
  const form = useForm<Values>({ ...props, defaultValues: (restored ? { ...baseline, ...restored } : props.defaultValues) as UseFormProps<Values>['defaultValues'] });

  // `activeKey` is the key the form was open under: a form that closes by its key becoming null must still save under the key it had.
  const save = (activeKey: string) => {
    if (!baselineRef.current || clearedRef.current) return;
    writeDraft(activeKey, baselineRef.current, form.getValues() as Record<string, unknown>, optionsRef.current.omit);
  };

  useEffect(() => {
    if (!key) return;
    const subscription = form.watch((_values, info) => {
      // Typing after a save starts a new draft; a reset after the save must not.
      if (info.type === 'change') clearedRef.current = false;
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => save(key), SAVE_DELAY_MS);
    });
    return () => {
      subscription.unsubscribe();
      // Closing within the delay must not lose the last keystrokes.
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = undefined; save(key); }
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    ...form,
    applyDraft: (values: Values) => {
      if (!key) return values;
      baselineRef.current = values as Record<string, unknown>;
      const saved = readDraft(key, values as Record<string, unknown>, omit);
      return (saved ? { ...values, ...saved } : values) as Values;
    },
    rebase: (values: Partial<Values>) => { baselineRef.current = { ...baselineRef.current, ...(values as Record<string, unknown>) }; },
    clearDraft: () => {
      clearTimeout(timerRef.current);
      timerRef.current = undefined;
      clearedRef.current = true;
      if (optionsRef.current.key) removeDraft(optionsRef.current.key);
    },
  };
}
