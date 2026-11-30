import { InputField } from './fields/InputField';
import { TextareaField } from './fields/TextareaField';
import { SelectField } from './fields/SelectField';
import { RadioField } from './fields/RadioField';
import { CheckboxField } from './fields/CheckboxField';
import type { FormFieldProps } from './types';

export type * from './types';
export { fieldControlVariants } from '@/components/ui/field-variants';

/**
 * One component for every form control. Pass `type` and the matching field renders:
 *
 *   text | email | password | number | tel | url | date | time | search  -> InputField
 *   textarea                                                               -> TextareaField
 *   select                                                                 -> SelectField
 *   radio                                                                  -> RadioField
 *   checkbox                                                               -> CheckboxField
 *
 * Look:  variant = outline (default) | filled | ghost,  size = sm | default | lg
 *
 * @example
 * <FormField type="email" name="email" label="Email" required
 *   value={email} onChange={setEmail} error={errors.email?.message} />
 */
export function FormField(props: FormFieldProps) {
  switch (props.type) {
    case 'textarea':
      return <TextareaField {...props} />;
    case 'select':
      return <SelectField {...props} />;
    case 'radio':
      return <RadioField {...props} />;
    case 'checkbox':
      return <CheckboxField {...props} />;
    default:
      return <InputField {...props} />;
  }
}

export default FormField;
