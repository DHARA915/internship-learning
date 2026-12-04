import type { Option } from '@/components/common/form-field/fields/Types';

/** What the form holds for each field. */
export type ConfigValue = string | boolean | string[];
export type ConfigValues = Record<string, ConfigValue>;

export interface ConfigField {
  name: string;
  label: string;
  /** `lines`: a textarea, one value per line (e.g. dropdown options). `multiselect` keeps the order values are picked in. */
  type: 'text' | 'number' | 'time' | 'color' | 'select' | 'multiselect' | 'checkbox' | 'lines';
  required?: boolean;
  maxLength?: number;
  /** ⓘ tooltip next to the label (checkbox: the text under it). */
  help?: string;
  placeholder?: string;
  /** Spans both columns of the form grid. */
  wide?: boolean;
  options?: readonly Option[];
  /** Only shown (and only checked) when this returns true. */
  showIf?: (values: ConfigValues) => boolean;
  disabledIf?: (values: ConfigValues) => boolean;
}

/** Empty value for a field type. */
export const emptyValue = (f: ConfigField): ConfigValue => (f.type === 'checkbox' ? false : f.type === 'multiselect' || f.type === 'lines' ? [] : '');

export const isEmpty = (v: ConfigValue | undefined) => (Array.isArray(v) ? v.length === 0 : typeof v === 'boolean' ? false : !String(v ?? '').trim());

