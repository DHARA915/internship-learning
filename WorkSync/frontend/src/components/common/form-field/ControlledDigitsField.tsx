import { Controller, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { digitsOnly } from '@/utils/zipCode';
import { FormField } from './FormField';

interface Props<Values extends FieldValues, Name extends FieldPath<Values>> {
  control: Control<Values>;
  name: Name;
  label: string;
  required?: boolean;
  /** Most digits kept (the value is cut here after cleaning; the box has no HTML limit, so pasted text with spaces is not cut short first). */
  maxLength?: number;
  placeholder?: string;
  className?: string;
  id?: string;
  helperText?: string;
  autoComplete?: string;
}

/**
 * A text field that takes digits only (a zip code): letters and symbols never get into the box, and pasted text is cleaned ("560 001" becomes "560001").
 * It shows the numeric keypad on a phone. The form's zod schema still checks the length and pattern, and the server checks again.
 *   <ControlledDigitsField control={control} name="zip" label="Zip Code" required maxLength={ZIP_MAX_LENGTH} />
 */
export function ControlledDigitsField<Values extends FieldValues, Name extends FieldPath<Values>>({ control, name, maxLength, ...fieldProps }: Props<Values, Name>) {
  return (
    <Controller control={control} name={name} render={({ field, fieldState }) => (
      <FormField {...fieldProps} type="text" inputMode="numeric" name={name} value={field.value as string}
        onChange={(value) => field.onChange(digitsOnly(String(value ?? '')).slice(0, maxLength))} onBlur={field.onBlur} inputRef={field.ref} error={fieldState.error?.message} />
    )} />
  );
}
