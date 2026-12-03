import { InputField } from './fields/InputField';
import { TextareaField } from './fields/TextareaField';
import { SelectField } from './fields/SelectField';
import { MultiSelectField } from './fields/MultiSelectField';
import { RadioField } from './fields/RadioField';
import { CheckboxField } from './fields/CheckboxField';
import { SwitchField } from './fields/SwitchField';
import type { FormFieldProps } from './fields/Types';

/**
 * One component for every form field; `type` picks the control.
 *   <FormField type="text" name="name" label="Name" value={v} onChange={(value) => set(value)} error={err} required />
 *   <FormField type="select" name="gender" label="Gender" options={[{ label: 'Male', value: 'Male' }]} value={v} onChange={...} />
 */
export function FormField(props: FormFieldProps) {
  switch (props.type) {
    case 'textarea': return <TextareaField {...props} />;
    case 'select': return <SelectField {...props} />;
    case 'multiselect': return <MultiSelectField {...props} />;
    case 'radio': return <RadioField {...props} />;
    case 'checkbox': return <CheckboxField {...props} />;
    case 'switch': return <SwitchField {...props} />;
    default: return <InputField {...props} />;
  }
}
