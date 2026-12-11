import { Controller, type Control, type FieldPath, type FieldPathValue, type FieldValues } from 'react-hook-form';
import { FormField } from './FormField';
import type { FormFieldProps } from './fields/Types';

type OwnedByForm = 'name' | 'value' | 'onChange' | 'onBlur' | 'inputRef' | 'error';
/** Every `FormField` prop except the ones react-hook-form owns; the union keeps `type` narrowing (a select still needs `options`). */
type FieldLook<Props> = Props extends unknown ? Omit<Props, OwnedByForm> : never;
export type ControlledFieldProps<Values extends FieldValues, Name extends FieldPath<Values>> = FieldLook<FormFieldProps> & {
  control: Control<Values>; name: Name;
  /** Runs after the form has taken the new value: a start date that fills an empty end date, a type that changes other fields. */
  onValueChange?: (value: FieldPathValue<Values, Name>) => void;
  /** Shown when the form has no error of its own for the field: a problem found by a live check on the server. */
  fallbackError?: string;
};

/**
 * A `FormField` wired to react-hook-form: value, change, blur, focus-on-error and the error message come from the form.
 *   <ControlledField control={control} name="weekday" type="select" label="Day" options={WEEKDAY_OPTIONS} required />
 * A field that must change the value on its way in (a number, a date range) uses `Controller` with `FormField` directly.
 */
export function ControlledField<Values extends FieldValues, Name extends FieldPath<Values>>({ control, name, onValueChange, fallbackError, ...fieldProps }: ControlledFieldProps<Values, Name>) {
  return (
    <Controller control={control} name={name} render={({ field, fieldState }) => (
      <FormField
        {...(fieldProps as FieldLook<FormFieldProps>)} name={name} value={field.value} onChange={(value: unknown) => { field.onChange(value ?? ''); onValueChange?.((value ?? '') as FieldPathValue<Values, Name>); }}
        onBlur={field.onBlur} inputRef={field.ref} error={fieldState.error?.message ?? fallbackError}
      />
    )} />
  );
}
