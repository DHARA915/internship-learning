import type { AppliedFilter } from './AppliedFilters';
import type { FilterSection, FilterValues } from './types';

/**
 * Turns applied values into chips using the same section config the drawer uses
 * (select / segmented values show their option labels; date ranges show "from – to").
 */
export function describeFilters(sections: FilterSection[], values: FilterValues): AppliedFilter[] {
  const out: AppliedFilter[] = [];
  for (const filterField of sections.flatMap((section) => section.fields)) {
    if (filterField.type === 'dateRange') {
      const from = values[filterField.key];
      const toValue = values[filterField.toKey];
      if (from) out.push({ key: filterField.key, label: `${filterField.label} from`, value: from });
      if (toValue) out.push({ key: filterField.toKey, label: `${filterField.label} to`, value: toValue });
      continue;
    }
    const value = values[filterField.key];
    if (!value) continue;
    if (filterField.type === 'multiselect') {
      const labels = value.split(',').filter(Boolean).map((item) => filterField.options.find((option) => String(option.value) === item)?.label ?? item);
      out.push({ key: filterField.key, label: filterField.label, value: labels.join(', ') });
    } else if (filterField.type === 'select' || filterField.type === 'segmented') {
      const options = typeof filterField.options === 'function' ? filterField.options(values) : filterField.options;
      out.push({ key: filterField.key, label: filterField.label, value: options.find((option) => String(option.value) === value)?.label ?? value });
    } else {
      out.push({ key: filterField.key, label: filterField.label, value: value });
    }
  }
  return out;
}
