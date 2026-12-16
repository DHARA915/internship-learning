import { MultiCombobox } from '@/components/ui/multi-combobox';
import { FieldWrapper } from '../FieldWrapper';
import type { MultiSelectFieldProps } from './Types';

/** Searchable multi select; chosen values show as chips. */
export function MultiSelectField({ name, id = name, label, value = [], onChange, onBlur, options, placeholder, emptyText, onCreate, createLabel, error, helperText, help, showError, required, disabled, className, look, ...aria }: MultiSelectFieldProps) {
  return (
    <FieldWrapper {...{ id, label, required, error, helperText, help, look, className, showError }}>
      <MultiCombobox id={id} state={error ? 'invalid' : 'default'} aria-label={aria['aria-label'] ?? (typeof label === 'string' ? label : undefined)}
        value={value} onChange={(values) => onChange?.(values, name)} onBlur={onBlur} disabled={disabled} options={[...options]}
        placeholder={placeholder} emptyText={emptyText} onCreate={onCreate} createLabel={createLabel} />
    </FieldWrapper>
  );
}
