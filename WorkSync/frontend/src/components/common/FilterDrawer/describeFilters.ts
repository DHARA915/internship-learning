import type { AppliedFilter } from './AppliedFilters';
import type { FilterSection, FilterValues } from './types';

/**
 * Turns applied values into chips using the same section config the drawer uses
 * (select / segmented values show their option labels; date ranges show "from – to").
 */
export function describeFilters(sections: FilterSection[], values: FilterValues): AppliedFilter[] {
  const out: AppliedFilter[] = [];
  for (const f of sections.flatMap((section) => section.fields)) {
    if (f.type === 'dateRange') {
      const from = values[f.key];
      const to = values[f.toKey];
      if (from) out.push({ key: f.key, label: `${f.label} from`, value: from });
      if (to) out.push({ key: f.toKey, label: `${f.label} to`, value: to });
      continue;
    }
    const v = values[f.key];
    if (!v) continue;
    if (f.type === 'multiselect') {
      const labels = v.split(',').filter(Boolean).map((item) => f.options.find((option) => String(option.value) === item)?.label ?? item);
      out.push({ key: f.key, label: f.label, value: labels.join(', ') });
    } else if (f.type === 'select' || f.type === 'segmented') {
      const options = typeof f.options === 'function' ? f.options(values) : f.options;
      out.push({ key: f.key, label: f.label, value: options.find((option) => String(option.value) === v)?.label ?? v });
    } else {
      out.push({ key: f.key, label: f.label, value: v });
    }
  }
  return out;
}
