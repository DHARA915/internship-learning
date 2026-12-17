import { Combobox } from '@/components/ui/combobox';
import { FieldWrapper } from '../FieldWrapper';
import type { SelectFieldProps } from './Types';

/** Searchable single select (Horilla select2 style). */
export function SelectField({ name, id = name, label, value = '', onChange, onBlur, options, placeholder, emptyText, clearable, compact, onCreate, createLabel, error, helperText, help, showError, required, disabled, className, look, inputRef, ...aria }: SelectFieldProps) {
  return (
    <FieldWrapper {...{ id, label, required, error, helperText, help, look, className, showError }}>
      <Combobox ref={inputRef} id={id} name={name} look={compact ? 'compact' : look === 'filter' ? 'filter' : 'form'} state={error ? 'invalid' : 'default'} disabled={disabled} clearable={compact ? false : clearable}
        aria-label={aria['aria-label'] ?? (typeof label === 'string' ? label : undefined)}
        value={value} onChange={(currentValue) => onChange?.(currentValue, name)} onBlur={onBlur} options={[...options]}
        placeholder={placeholder} emptyText={emptyText} onCreate={onCreate} createLabel={createLabel} />
    </FieldWrapper>
  );
}
