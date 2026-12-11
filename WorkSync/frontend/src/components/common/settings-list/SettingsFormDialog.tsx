import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ChevronLeft, ChevronRight, LoaderCircle, X } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField, setServerErrors } from '@/components/common/form-field';
import { ApiError } from '@/services/http/apiError';
import { cn } from '@/lib/cn';
import { isMissing, type SettingsField, type SettingsStep, type SettingsValues } from './settingsFields';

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
    <Dialog open={open} onOpenChange={(currentOpen) => !currentOpen && onClose()}>
      {open && <Body key={resetKey} onClose={onClose} {...rest} />}
    </Dialog>
  );
}

/** The checks of a field list: every shown, required field must have something in it (a `selects` list at least `min` picks). */
const settingsSchema = (fields: SettingsField[]) => z.record(z.string(), z.union([z.string(), z.boolean(), z.array(z.string())])).superRefine((values, context) => {
  for (const settingsField of fields) {
    if (settingsField.showIf && !settingsField.showIf(values)) continue;
    if (!isMissing(settingsField, values[settingsField.name])) continue;
    context.addIssue({
      code: 'custom', path: [settingsField.name],
      message: settingsField.type === 'selects' ? `Choose at least ${settingsField.min ?? 1} ${settingsField.label.toLowerCase()}s` : `${settingsField.label} is required`,
    });
  }
});

function Body({ title, fields, initialValues, onSubmit, onClose, onAddAnother, steps, idPrefix = 'field', size }: Omit<SettingsFormDialogProps, 'open' | 'resetKey'>) {
  const { control, handleSubmit, reset, trigger, setError, clearErrors, formState: { isSubmitting: saving } } = useForm<SettingsValues>({ resolver: zodResolver(settingsSchema(fields)), defaultValues: initialValues });
  const values = useWatch({ control }) as SettingsValues;
  const [step, setStep] = useState(0);
  const visible = fields.filter((field) => !field.showIf || field.showIf(values));
  const shown = steps ? visible.filter((settingsField) => (settingsField.step ?? 0) === step) : visible;
  const lastStep = !steps || step === steps.length - 1;
  const wideForm = shown.length > 3;

  const next = async () => {
    if (await trigger(shown.map((settingsField) => settingsField.name))) setStep((previousStep) => previousStep + 1);
  };

  /** In a wizard, opens the first step with an error. */
  const goToError = (errored: string[]) => {
    if (!steps) return;
    const first = fields.filter((field) => errored.includes(field.name)).map((field) => field.step ?? 0).sort()[0];
    if (first !== undefined) setStep(first);
  };

  const save = (addAnother: boolean) => handleSubmit(
    async (submitted) => {
      try {
        await onSubmit(submitted);
        if (addAnother && onAddAnother) { reset(onAddAnother(submitted)); setStep(0); } else onClose();
      } catch (error) {
        if (error instanceof ApiError && setServerErrors(error, setError)) goToError(Object.keys(error.errors));
        else toast.error((error as Error).message, { duration: 8000 });
      }
    },
    (invalid) => goToError(Object.keys(invalid)),
  )();

  return (
    <DialogContent title={title} size={size ?? (wideForm || steps ? 'lg' : 'md')} footer={
      <>
        {steps && step > 0 && <Button variant="secondary" disabled={saving} onClick={() => setStep((previousStep) => previousStep - 1)}><ChevronLeft className="size-4" /> Back</Button>}
        {!lastStep ? (
          <Button onClick={() => void next()}>Next <ChevronRight className="size-4" /></Button>
        ) : (
          <>
            {onAddAnother && <Button variant="soft" disabled={saving} onClick={() => void save(true)}>Save And Add Another</Button>}
            <Button disabled={saving} onClick={() => void save(false)}>{saving && <LoaderCircle className="size-3.5 animate-spin" />} Save</Button>
          </>
        )}
      </>
    }>
      {steps && (
        <ol className="mb-5 grid gap-2 sm:grid-cols-2" aria-label="Steps">
          {steps.map((currentStep, index) => (
            <li key={currentStep.title} aria-current={index === step ? 'step' : undefined}
              className={cn('flex items-center gap-3 rounded-md border px-3 py-2.5', index === step ? 'border-primary' : 'border-border')}>
              <span className={cn('grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold',
                index === step ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>{index + 1}</span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{currentStep.title}</span>
                <span className="block truncate text-xs text-muted-foreground">{currentStep.hint}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      <form noValidate className={cn('grid gap-4', wideForm && 'sm:grid-cols-2')}
        onSubmit={(event) => { event.preventDefault(); if (lastStep) void save(false); else void next(); }}>
        {shown.map((settingsField, index) => (
          <Controller key={settingsField.name} control={control} name={settingsField.name} render={({ field, fieldState }) => {
            const change = (settingsValue: SettingsValues[string]) => { if (fieldState.error) clearErrors(settingsField.name); field.onChange(settingsValue); };
            const common = {
              name: settingsField.name, id: `${idPrefix}-${settingsField.name}`, label: settingsField.label, required: settingsField.required, error: fieldState.error?.message,
              disabled: settingsField.disabledIf?.(values), className: cn(settingsField.wide && 'sm:col-span-2'), onBlur: field.onBlur, inputRef: field.ref,
            };
            const settingsValue = field.value;
            switch (settingsField.type) {
              case 'checkbox':
                return <FormField type="checkbox" {...common} value={Boolean(settingsValue)} onChange={change} helperText={settingsField.help} />;
              case 'switch':
                return <FormField type="switch" {...common} help={settingsField.help} value={Boolean(settingsValue)} onChange={change} />;
              case 'select':
                return <FormField type="select" {...common} help={settingsField.help} value={String(settingsValue ?? '')} onChange={(value) => change(value ?? '')}
                  options={settingsField.options ?? []} placeholder={settingsField.placeholder ?? `---Choose ${settingsField.label}---`} clearable={!settingsField.required} />;
              case 'multiselect':
                return <FormField type="multiselect" {...common} help={settingsField.help} value={(settingsValue as string[]) ?? []} onChange={change}
                  options={settingsField.options ?? []} placeholder={settingsField.placeholder ?? ''} />;
              case 'selects':
                return <SelectList idPrefix={idPrefix} field={settingsField} value={(settingsValue as string[]) ?? []} error={fieldState.error?.message} onChange={change} />;
              case 'lines':
                return <FormField type="textarea" {...common} help={settingsField.help} rows={4} placeholder={settingsField.placeholder}
                  value={((settingsValue as string[] | undefined) ?? []).join('\n')} onChange={(value) => change(value.split('\n'))} />;
              default:
                return <FormField type={settingsField.type} {...common} help={settingsField.help} value={String(settingsValue ?? '')} onChange={change}
                  maxLength={settingsField.maxLength} placeholder={settingsField.placeholder ?? settingsField.label} autoFocus={index === 0 && settingsField.type === 'text'}
                  inputClassName={settingsField.type === 'color' ? 'h-9 w-20 cursor-pointer p-1' : undefined} />;
            }
          }} />
        ))}
        <Button variant="bare" type="submit" className="hidden" />
      </form>
    </DialogContent>
  );
}

/** Horilla rotating shift form: "Shift 1", "Shift 2" … and "Add more shift..". Each value can be picked once. */
function SelectList({ idPrefix, field: field, value, error, onChange }: { idPrefix: string; field: SettingsField; value: string[]; error?: string; onChange: (values: string[]) => void }) {
  const min = field.min ?? 1;
  const items = value.length >= min ? value : [...value, ...Array<string>(min - value.length).fill('')];
  const put = (currentIndex: number, currentValue: string) => onChange(items.map((item, index) => (index === currentIndex ? currentValue : item)));
  return (
    <div className="grid gap-4 sm:col-span-2">
      {items.map((item, index) => (
        <div key={index} className="flex items-end gap-2">
          <FormField type="select" name={`${field.name}-${index}`} id={`${idPrefix}-${field.name}-${index}`} label={`${field.label} ${index + 1}`} required={field.required && index < min}
            className="min-w-0 flex-1" value={item} onChange={(currentValue) => put(index, currentValue ?? '')} clearable={index >= min}
            options={(field.options ?? []).filter((option) => option.value === item || !items.includes(option.value))} placeholder={`---Choose ${field.label} ${index + 1}---`} />
          {index >= min && (
            <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${field.label} ${index + 1}`} onClick={() => onChange(items.filter((_, currentIndex) => currentIndex !== index))}>
              <X className="size-4" />
            </Button>
          )}
        </div>
      ))}
      {error && <p role="alert" className="-mt-2 text-xs text-destructive">{error}</p>}
      {items.length < (field.max ?? 10) && (
        <Button variant="link" className="justify-self-end text-sm" onClick={() => onChange([...items, ''])}>{field.addLabel ?? 'Add more..'}</Button>
      )}
    </div>
  );
}
