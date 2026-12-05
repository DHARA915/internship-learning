import { useState } from 'react';
import { ChevronLeft, ChevronRight, LoaderCircle, X } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { ApiError } from '@/services/http/apiError';
import { cn } from '@/lib/cn';
import { isMissing, type SettingsField, type SettingsStep, type SettingsValue, type SettingsValues } from './settingsFields';

interface SettingsFormDialogProps {
  open: boolean;
  title: string;
  fields: SettingsField[];
  initialValues: SettingsValues;
  /** Saves the values; reject with an ApiError to show its field errors. */
  onSubmit: (values: SettingsValues) => Promise<unknown>;
  onClose: () => void;
  /** Shows "Save And Add Another"; gets the saved values and returns the next form's values. */
  onAddAnother?: (saved: SettingsValues) => SettingsValues;
  /** Changes the dialog body (new row vs another row) so the form starts fresh. */
  resetKey: string;
  /** Prefix of the inputs' ids (e.g. `org` → `org-name`). */
  idPrefix?: string;
  /** Dialog width; by default `lg` for more than 3 fields (2 columns), else `md`. */
  size?: 'sm' | 'md' | 'lg';
  /** Splits the form into steps (fields pick theirs with `step`), with Next / Back. */
  steps?: SettingsStep[];
}

/**
 * Create / Update dialog built from a field list (Horilla "Create Shift" / "Create Department" / "Create Work Type" modals).
 * Required fields are checked before sending; server field errors show under their fields.
 */
export function SettingsFormDialog({ open, onClose, resetKey, ...rest }: SettingsFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      {open && <Body key={resetKey} onClose={onClose} {...rest} />}
    </Dialog>
  );
}

function Body({ title, fields, initialValues, onSubmit, onClose, onAddAnother, steps, idPrefix = 'field', size }: Omit<SettingsFormDialogProps, 'open' | 'resetKey'>) {
  const [values, setValues] = useState<SettingsValues>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState(0);
  const visible = fields.filter((f) => !f.showIf || f.showIf(values));
  const shown = steps ? visible.filter((f) => (f.step ?? 0) === step) : visible;
  const lastStep = !steps || step === steps.length - 1;
  const wideForm = shown.length > 3;

  const set = (name: string, v: SettingsValue) => {
    setValues((s) => ({ ...s, [name]: v }));
    if (errors[name]) setErrors(({ [name]: _gone, ...others }) => others);
  };
  const missingIn = (list: SettingsField[]) => Object.fromEntries(list.filter((f) => isMissing(f, values[f.name]))
    .map((f) => [f.name, f.type === 'selects' ? `Choose at least ${f.min ?? 1} ${f.label.toLowerCase()}s` : `${f.label} is required`]));

  const next = () => {
    const missing = missingIn(shown);
    if (Object.keys(missing).length) setErrors(missing);
    else setStep((s) => s + 1);
  };

  const save = async (addAnother: boolean) => {
    const missing = missingIn(visible);
    if (Object.keys(missing).length) { setErrors(missing); goToError(missing); return; }
    setSaving(true);
    try {
      await onSubmit(values);
      if (addAnother && onAddAnother) { setValues(onAddAnother(values)); setErrors({}); setStep(0); } else onClose();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errors).length) { setErrors(err.errors); goToError(err.errors); }
      else toast.error((err as Error).message, { duration: 8000 });
    } finally {
      setSaving(false);
    }
  };
  /** In a wizard, opens the first step with an error. */
  const goToError = (errs: Record<string, string>) => {
    if (!steps) return;
    const first = fields.filter((f) => errs[f.name]).map((f) => f.step ?? 0).sort()[0];
    if (first !== undefined) setStep(first);
  };

  return (
    <DialogContent title={title} size={size ?? (wideForm || steps ? 'lg' : 'md')} footer={
      <>
        {steps && step > 0 && <Button variant="secondary" disabled={saving} onClick={() => setStep((s) => s - 1)}><ChevronLeft className="size-4" /> Back</Button>}
        {!lastStep ? (
          <Button onClick={next}>Next <ChevronRight className="size-4" /></Button>
        ) : (
          <>
            {onAddAnother && <Button className="bg-primary/45 hover:bg-primary/60" disabled={saving} onClick={() => void save(true)}>Save And Add Another</Button>}
            <Button disabled={saving} onClick={() => void save(false)}>{saving && <LoaderCircle className="size-3.5 animate-spin" />} Save</Button>
          </>
        )}
      </>
    }>
      {steps && (
        <ol className="mb-5 grid gap-2 sm:grid-cols-2" aria-label="Steps">
          {steps.map((s, i) => (
            <li key={s.title} aria-current={i === step ? 'step' : undefined}
              className={cn('flex items-center gap-3 rounded-md border px-3 py-2.5', i === step ? 'border-primary' : 'border-border')}>
              <span className={cn('grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold',
                i === step ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>{i + 1}</span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{s.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{s.hint}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <form noValidate className={cn('grid gap-4', wideForm && 'sm:grid-cols-2')}
        onSubmit={(e) => { e.preventDefault(); if (lastStep) void save(false); else next(); }}>
        {shown.map((f, i) => {
          const common = {
            name: f.name, id: `${idPrefix}-${f.name}`, label: f.label, required: f.required, error: errors[f.name],
            disabled: f.disabledIf?.(values), className: cn(f.wide && 'sm:col-span-2'),
          };
          const v = values[f.name];
          switch (f.type) {
            case 'checkbox':
              return <FormField key={f.name} type="checkbox" {...common} value={Boolean(v)} onChange={(x) => set(f.name, x)} helperText={f.help} />;
            case 'switch':
              return <FormField key={f.name} type="switch" {...common} help={f.help} value={Boolean(v)} onChange={(x) => set(f.name, x)} />;
            case 'select':
              return <FormField key={f.name} type="select" {...common} help={f.help} value={String(v ?? '')} onChange={(x) => set(f.name, x ?? '')}
                options={f.options ?? []} placeholder={f.placeholder ?? `---Choose ${f.label}---`} clearable={!f.required} />;
            case 'multiselect':
              return <FormField key={f.name} type="multiselect" {...common} help={f.help} value={(v as string[]) ?? []} onChange={(x) => set(f.name, x)}
                options={f.options ?? []} placeholder={f.placeholder ?? ''} />;
            case 'selects':
              return <SelectList key={f.name} idPrefix={idPrefix} field={f} value={(v as string[]) ?? []} error={errors[f.name]} onChange={(x) => set(f.name, x)} />;
            case 'lines':
              return <FormField key={f.name} type="textarea" {...common} help={f.help} rows={4} placeholder={f.placeholder}
                value={(v as string[]).join('\n')} onChange={(x) => set(f.name, x.split('\n'))} />;
            default:
              return <FormField key={f.name} type={f.type} {...common} help={f.help} value={String(v ?? '')} onChange={(x) => set(f.name, x)}
                maxLength={f.maxLength} placeholder={f.placeholder ?? f.label} autoFocus={i === 0 && f.type === 'text'}
                inputClassName={f.type === 'color' ? 'h-9 w-20 cursor-pointer p-1' : undefined} />;
          }
        })}
        <button type="submit" hidden />
      </form>
    </DialogContent>
  );
}

/** Horilla rotating shift form: "Shift 1", "Shift 2" … and "Add more shift..". Each value can be picked once. */
function SelectList({ idPrefix, field: f, value, error, onChange }: { idPrefix: string; field: SettingsField; value: string[]; error?: string; onChange: (v: string[]) => void }) {
  const min = f.min ?? 1;
  const items = value.length >= min ? value : [...value, ...Array<string>(min - value.length).fill('')];
  const put = (i: number, v: string) => onChange(items.map((x, j) => (j === i ? v : x)));
  return (
    <div className="grid gap-4 sm:col-span-2">
      {items.map((x, i) => (
        <div key={i} className="flex items-end gap-2">
          <FormField type="select" name={`${f.name}-${i}`} id={`${idPrefix}-${f.name}-${i}`} label={`${f.label} ${i + 1}`} required={f.required && i < min}
            className="min-w-0 flex-1" value={x} onChange={(v) => put(i, v ?? '')} clearable={i >= min}
            options={(f.options ?? []).filter((o) => o.value === x || !items.includes(o.value))} placeholder={`---Choose ${f.label} ${i + 1}---`} />
          {i >= min && (
            <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${f.label} ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>
              <X className="size-4" />
            </Button>
          )}
        </div>
      ))}
      {error && <p role="alert" className="-mt-2 text-xs text-destructive">{error}</p>}
      {items.length < (f.max ?? 10) && (
        <button type="button" className="justify-self-end text-sm text-primary hover:underline" onClick={() => onChange([...items, ''])}>{f.addLabel ?? 'Add more..'}</button>
      )}
    </div>
  );
}
