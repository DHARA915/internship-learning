import type { ReactNode } from 'react';
import type { VariantProps } from 'class-variance-authority';
import type { inputVariants } from '@/components/ui/input';
import type { fieldLookVariants } from '../fieldVariants';

export type FieldType = InputType | 'textarea' | 'select' | 'multiselect' | 'radio' | 'checkbox' | 'switch';
export type InputType = 'text' | 'email' | 'password' | 'search' | 'number' | 'tel' | 'url' | 'time' | 'date' | 'color';

export interface Option { label: string; value: string; disabled?: boolean }

/** form = data forms (12px label), detail = contract-style (13px label + help icon), auth = login screen. */
export type FieldLook = NonNullable<VariantProps<typeof fieldLookVariants>['look']>;

/** Props every field shares. `value` + `onChange(value, name)` make each field controlled (works with react-hook-form's Controller). */
export interface BaseFieldProps<V> {
  name: string;
  /** DOM id for the control and its label (default: `name`). Error text gets `${id}-error`. */
  id?: string;
  label?: ReactNode;
  value?: V;
  onChange?: (value: V, name: string) => void;
  onBlur?: () => void;
  error?: string;
  /** false: mark the control invalid but render `error` yourself (default true). */
  showError?: boolean;
  helperText?: string;
  /** Small ⓘ next to the label with this tooltip. */
  help?: string;
  required?: boolean;
  disabled?: boolean;
  /** Wrapper class (e.g. grid span). */
  className?: string;
  look?: FieldLook;
  /** Ref of the focusable control (pass react-hook-form's `field.ref` so errors can focus it). */
  inputRef?: (element: HTMLElement | null) => void;
  'aria-label'?: string;
}

export interface InputFieldProps extends Omit<BaseFieldProps<string>, 'value'>, Pick<VariantProps<typeof inputVariants>, 'size' | 'tone'> {
  type?: InputType;
  /** Numbers are shown as typed; onChange always gives a string. */
  value?: string | number;
  placeholder?: string;
  inputClassName?: string;
  autoComplete?: string;
  autoFocus?: boolean;
  inputMode?: 'text' | 'email' | 'numeric' | 'decimal' | 'tel' | 'url' | 'search';
  minLength?: number;
  maxLength?: number;
  min?: number | string;
  max?: number | string;
  step?: number | string;
  /** Password eye button (default true). */
  passwordToggle?: boolean;
  /** Built-in checks per type (email, tel, url, password, number range). Off by default: forms validate with zod. */
  validate?: boolean;
  onValidate?: (error: string | undefined, name: string) => void;
  /** Password: require upper, lower, digit and symbol. */
  requireStrong?: boolean;
}

export interface TextareaFieldProps extends BaseFieldProps<string> {
  type: 'textarea';
  placeholder?: string;
  rows?: number;
  maxLength?: number;
  inputClassName?: string;
}

export interface SelectFieldProps extends BaseFieldProps<string> {
  type: 'select';
  options: Option[] | readonly Option[];
  placeholder?: string;
  emptyText?: string;
  /** Show the ✕ clear button (default true). */
  clearable?: boolean;
  /** The small select that sits inside a table cell or a toolbar (no label above it, no clear button). */
  compact?: boolean;
  /** Adds a last "Create New …" option; receives the typed search text. */
  onCreate?: (query: string) => void;
  createLabel?: string;
}

export interface MultiSelectFieldProps extends BaseFieldProps<string[]> {
  type: 'multiselect';
  options: Option[] | readonly Option[];
  placeholder?: string;
  emptyText?: string;
  onCreate?: (query: string) => void;
  createLabel?: string;
}

export interface RadioFieldProps extends BaseFieldProps<string> {
  type: 'radio';
  options: Option[] | readonly Option[];
  orientation?: 'horizontal' | 'vertical';
}

export interface CheckboxFieldProps extends BaseFieldProps<boolean> {
  type: 'checkbox';
  /** Classes of the box itself (the wrapper takes `className`). */
  inputClassName?: string;
  /** The dash of a "some selected" Select All box. */
  indeterminate?: boolean;
}
export interface SwitchFieldProps extends BaseFieldProps<boolean> { type: 'switch' }

export type FormFieldProps =
  | (InputFieldProps & { type?: InputType })
  | TextareaFieldProps
  | SelectFieldProps
  | MultiSelectFieldProps
  | RadioFieldProps
  | CheckboxFieldProps
  | SwitchFieldProps;
