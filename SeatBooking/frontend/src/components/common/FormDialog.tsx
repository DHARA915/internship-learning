import type { ReactNode } from 'react';
import { CommonDialog } from '@/components/common/CommonDialog';
import { FormField, type FieldOption, type FormFieldProps, type FormFieldType } from '@/components/form-field/FormField';
import { cn } from '@/lib/utils';

export type FormValues = Record<string, any>;
export type FormErrors = Record<string, string | undefined>;

/** One field in a modal. Pass an array of these to <FormDialog fields={...} />. */
export interface FieldConfig {
  name: string;
  label: string;
  /** Any FormField type that holds a string value (checkbox holds a boolean, so it is left out). */
  type?: Exclude<FormFieldType, 'checkbox'>;
  placeholder?: string;
  helperText?: string;
  options?: FieldOption[];
  required?: boolean;
  min?: number;
  /** 2 = full width on tablet+ (default 1). */
  span?: 1 | 2;
  /** Small heading rendered above this field. */
  section?: string;
  /** Return false to hide the field based on current values (e.g. price only when "paid"). */
  visibleWhen?: (values: FormValues) => boolean;
}

interface FormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  icon?: ReactNode;
  fields: FieldConfig[];
  values: FormValues;
  errors: FormErrors;
  onChange: (name: string, value: string) => void;
  onSubmit: () => void | boolean | Promise<void | boolean>;
  onSaveDraft?: () => void | boolean | Promise<void | boolean>;
  saveLabel?: string;
}

export function FormDialog({ fields, values, errors, onChange, ...dialog }: FormDialogProps) {
  return (
    <CommonDialog {...dialog}>
      <div className="grid gap-x-4 gap-y-5 tablet:grid-cols-2">
        {fields.map((f) => {
          if (f.visibleWhen && !f.visibleWhen(values)) return null;
          return (
            <FormFieldWithSection key={f.name} section={f.section}>
              <FormField
                {...({
                  type: f.type ?? 'text',
                  name: f.name,
                  label: f.label,
                  placeholder: f.placeholder,
                  helperText: f.helperText,
                  options: f.options ?? [],
                  required: f.required,
                  min: f.min,
                  value: values[f.name] ?? '',
                  onChange: (v: string) => onChange(f.name, v),
                  error: errors[f.name],
                  className: cn(f.span === 2 && 'tablet:col-span-2'),
                  // one config object serves every type; the switch in FormField picks the props it needs
                } as FormFieldProps)}
              />
            </FormFieldWithSection>
          );
        })}
      </div>
    </CommonDialog>
  );
}

function FormFieldWithSection({ section, children }: { section?: string; children: ReactNode }) {
  return (
    <>
      {section && (
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground tablet:col-span-2">{section}</h3>
      )}
      {children}
    </>
  );
}
