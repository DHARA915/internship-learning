import type { ReactNode } from 'react';
import type { Option } from '@/types/common.types';

/** Current filter values, keyed by field key ('' / undefined = not filtering). */
export type FilterValues = Record<string, string | undefined>;

interface BaseField {
  key: string;
  label: string;
  /** Half width: two such fields sit side by side (Horilla: Wage Type | Filing Status). */
  half?: boolean;
}

export type FilterField =
  | (BaseField & { type: 'text'; placeholder?: string })
  /** Searchable select. `options` may depend on other draft values (e.g. positions by department). */
  | (BaseField & { type: 'select'; placeholder?: string; options: Option[] | ((draft: FilterValues) => Option[]) })
  /** Searchable multi select; the value is comma-separated, e.g. 'draft,active'. */
  | (BaseField & { type: 'multiselect'; placeholder?: string; options: Option[] })
  /** Number input (e.g. Contract wage at least). */
  | (BaseField & { type: 'number'; placeholder?: string })
  /** Segmented buttons, e.g. Active? Any / Yes / No ('' = Any). */
  | (BaseField & { type: 'segmented'; options: Option[] })
  /** Two date inputs; `key` is the "from" key, `toKey` the "to" key. */
  | (BaseField & { type: 'dateRange'; toKey: string });

export interface FilterSection {
  /** Omit for fields shown above the accordions (e.g. "Name or Badge ID"). */
  title?: string;
  icon?: ReactNode;
  defaultOpen?: boolean;
  fields: FilterField[];
}
