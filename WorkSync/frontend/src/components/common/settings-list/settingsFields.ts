import type { Option } from '@/components/common/form-field/fields/Types';

/** What the form holds for each field. */
export type SettingsValue = string | boolean | string[];
export type SettingsValues = Record<string, SettingsValue>;

export interface SettingsField {
  name: string;
  label: string;
  /**
   * `lines`: a textarea, one value per line (e.g. dropdown options). `multiselect` keeps the order values are picked in.
   * `selects`: numbered dropdowns ("Shift 1", "Shift 2") with an "Add more …" link; the value is the picked ids in order.
   */
  type: 'text' | 'number' | 'time' | 'color' | 'select' | 'multiselect' | 'checkbox' | 'switch' | 'lines' | 'selects';
  required?: boolean;
  maxLength?: number;
  /** ⓘ tooltip next to the label (checkbox: the text under it). */
  help?: string;
  placeholder?: string;
  /** Spans both columns of the form grid. */
  wide?: boolean;
  options?: readonly Option[];
  /** Only shown (and only checked) when this returns true. */
  showIf?: (values: SettingsValues) => boolean;
  disabledIf?: (values: SettingsValues) => boolean;
  /** Value of a new form (otherwise empty). */
  defaultValue?: SettingsValue;
  /** `selects`: how many dropdowns are required / allowed, and the add link ("Add more shift.."). */
  min?: number;
  max?: number;
  addLabel?: string;
  /** Wizard step (0-based) when the form has steps. */
  step?: number;
}

/** A step of a wizard form (Horilla "1 Field · Label, type and options"). */
export interface SettingsStep { title: string; hint: string }

/** Empty value for a field type. */
export const emptyValue = (f: SettingsField): SettingsValue =>
  (f.type === 'checkbox' || f.type === 'switch' ? false : f.type === 'multiselect' || f.type === 'lines' || f.type === 'selects' ? [] : '');

/** A required field with nothing in it (`selects`: fewer than `min` picked). */
export const isMissing = (f: SettingsField, v: SettingsValue | undefined) =>
  !!f.required && (f.type === 'selects' ? ((v as string[] | undefined) ?? []).filter(Boolean).length < (f.min ?? 1) : isEmpty(v));

export const isEmpty = (v: SettingsValue | undefined) => (Array.isArray(v) ? v.length === 0 : typeof v === 'boolean' ? false : !String(v ?? '').trim());

