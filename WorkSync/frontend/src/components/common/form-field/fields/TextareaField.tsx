import { Textarea } from '@/components/ui/textarea';
import { FieldWrapper } from '../FieldWrapper';
import type { TextareaFieldProps } from './Types';

export function TextareaField({ name, id = name, label, value = '', onChange, onBlur, placeholder, rows, maxLength, error, helperText, help, showError, required, disabled, className, look, inputRef, inputClassName, ...aria }: TextareaFieldProps) {
  return (
    <FieldWrapper {...{ id, label, required, error, helperText, help, look, className, showError }}>
      <Textarea id={id} name={name} ref={inputRef} rows={rows} maxLength={maxLength} placeholder={placeholder} disabled={disabled} value={value}
        className={inputClassName} state={error ? 'invalid' : 'default'} aria-label={aria['aria-label']} aria-describedby={error && showError !== false ? `${id}-error` : undefined}
        onChange={(event) => onChange?.(event.target.value, name)} onBlur={onBlur} />
    </FieldWrapper>
  );
}
