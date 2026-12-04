import { useState } from 'react';
import { Check, LoaderCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/common/form-field';
import { ApiError } from '@/services/http/apiError';
import { cn } from '@/lib/cn';
import { isEmpty, type ConfigField, type ConfigValue, type ConfigValues } from './configFields';

interface ConfigFormDialogProps {
  /** Open while set: `'new'` creates, anything else edits. */
  open: boolean;
  title: string;
  fields: ConfigField[];
  initialValues: ConfigValues;
  /** Saves the values; reject with an ApiError to show its field errors. */
  onSubmit: (values: ConfigValues) => Promise<unknown>;
  onClose: () => void;
  /** Shows "Save and add another"; gets the saved values and returns the next form's values. */
  onAddAnother?: (saved: ConfigValues) => ConfigValues;
  /** Changes the dialog body (new row vs another row) so the form starts fresh. */
  resetKey: string;
}

/**
 * Create / Update dialog for a settings list (Horilla "Create Shift" modal), built from a field list.
 * Required fields are checked before sending; server field errors show under their fields.
 */
export function ConfigFormDialog({ open, onClose, resetKey, ...rest }: ConfigFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      {open && <Body key={resetKey} onClose={onClose} {...rest} />}
    </Dialog>
  );
}

function Body({ title, fields, initialValues, onSubmit, onClose, onAddAnother }: Omit<ConfigFormDialogProps, 'open' | 'resetKey'>) {
  const [values, setValues] = useState<ConfigValues>(initialValues);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const shown = fields.filter((f) => !f.showIf || f.showIf(values));
  const wideForm = shown.length > 3;

  const set = (name: string, v: ConfigValue) => {
    setValues((s) => ({ ...s, [name]: v }));
    if (errors[name]) setErrors(({ [name]: _gone, ...others }) => others);
  };

  const save = async (addAnother: boolean) => {
    const missing = Object.fromEntries(shown.filter((f) => f.required && isEmpty(values[f.name])).map((f) => [f.name, `${f.label} is required`]));
    if (Object.keys(missing).length) { setErrors(missing); return; }
    setSaving(true);
    try {
      await onSubmit(values);
      if (addAnother && onAddAnother) { setValues(onAddAnother(values)); setErrors({}); } else onClose();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.errors).length) setErrors(err.errors);
      else toast.error((err as Error).message, { duration: 8000 });
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogContent title={title} size={wideForm ? 'lg' : 'md'} footer={
      <>
        {onAddAnother && <Button variant="outline" disabled={saving} onClick={() => void save(true)}>Save and add another</Button>}
        <Button disabled={saving} onClick={() => void save(false)}>
          {saving ? <LoaderCircle className="size-3.5 animate-spin" /> : <Check className="size-3.5" />} Save
        </Button>
      </>
    }>
      <form noValidate className={cn('grid gap-4', wideForm && 'sm:grid-cols-2')} onSubmit={(e) => { e.preventDefault(); void save(false); }}>
        {shown.map((f, i) => {
          const common = {
            name: f.name, id: `cfg-${f.name}`, label: f.label, required: f.required, error: errors[f.name],
            disabled: f.disabledIf?.(values), className: cn(f.wide && 'sm:col-span-2'),
          };
          const v = values[f.name];
          switch (f.type) {
            case 'checkbox':
              return <FormField key={f.name} type="checkbox" {...common} value={Boolean(v)} onChange={(x) => set(f.name, x)} helperText={f.help} />;
            case 'select':
              return <FormField key={f.name} type="select" {...common} help={f.help} value={String(v ?? '')} onChange={(x) => set(f.name, x ?? '')}
                options={f.options ?? []} placeholder={f.placeholder ?? `---Choose ${f.label}---`} clearable={!f.required} />;
            case 'multiselect':
              return <FormField key={f.name} type="multiselect" {...common} help={f.help} value={(v as string[]) ?? []} onChange={(x) => set(f.name, x)}
                options={f.options ?? []} placeholder={f.placeholder ?? `Choose ${f.label.toLowerCase()}…`} />;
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
