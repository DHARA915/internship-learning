import type { ReactNode } from 'react';
import type { FieldSize, FieldVariant } from '@/components/ui/field-variants';

export type InputType = 'text' | 'email' | 'password' | 'number' | 'tel' | 'url' | 'date' | 'time' | 'search';

export type FormFieldType = InputType | 'textarea' | 'select' | 'radio' | 'checkbox';

export interface FieldOption {
  label: string;
  value: string;
  disabled?: boolean;
}

/** Props shared by every field. */
export interface BaseFieldProps<V> {
  name: string;
  label?: string;
  value?: V;
  /** Called with the new value and the field name, so one handler can serve a whole form. */
  onChange?: (value: V, name: string) => void;
  onBlur?: () => void;
  /** External error (react-hook-form, zod, server). Always wins over the built-in one. */
  error?: string;
  helperText?: string;
  required?: boolean;
  disabled?: boolean;
  /** Classes for the outer wrapper (label + control + message). */
  className?: string;
  /** outline (default) | filled | ghost — see ui/field-variants.ts */
  variant?: FieldVariant;
  /** sm | default | lg */
  size?: FieldSize;
  'aria-label'?: string;
}

export interface InputFieldProps extends Omit<BaseFieldProps<string>, 'value'> {
  type?: InputType;
  /** numbers are accepted for convenience; onChange always gives back a string (what the DOM holds) */
  value?: string | number;
  placeholder?: string;
  autoComplete?: string;
  /** Icon on the left inside the input (search gets one automatically). */
  leftIcon?: ReactNode;

  /**
   * Built-in validation on blur, then live while typing.
   * Off by default: forms that use react-hook-form + zod pass `error` instead.
   */
  validate?: boolean;
  onValidate?: (error: string | undefined, name: string) => void;

  // per-type options
  minLength?: number; // text, password (default 8), tel (default 10)
  maxLength?: number; // text, tel (default 10)
  /** number: a number. date: "yyyy-mm-dd" (earlier days are greyed out in the picker). time: "HH:mm". */
  min?: number | string;
  max?: number | string;
  step?: number; // number, time
  requireStrong?: boolean; // password: upper + lower + digit + special
}

export interface TextareaFieldProps extends BaseFieldProps<string> {
  placeholder?: string;
  rows?: number;
  maxLength?: number;
}

export interface SelectFieldProps extends BaseFieldProps<string> {
  options: FieldOption[];
  placeholder?: string;
}

export interface RadioFieldProps extends BaseFieldProps<string> {
  options: FieldOption[];
  orientation?: 'vertical' | 'horizontal';
}

export type CheckboxFieldProps = Omit<BaseFieldProps<boolean>, 'variant' | 'size'>;

/** Discriminated union: `type` decides which props are valid. */
export type FormFieldProps =
  | InputFieldProps
  | ({ type: 'textarea' } & TextareaFieldProps)
  | ({ type: 'select' } & SelectFieldProps)
  | ({ type: 'radio' } & RadioFieldProps)
  | ({ type: 'checkbox' } & CheckboxFieldProps);
