import { useState } from 'react';
import { useListValue } from '@/hooks/store/useListValue';
import type { SortOrder } from '@/components/common/DataTable';
import type { FilterValues } from '@/components/common/FilterDrawer';
import { useDebounce } from '@/hooks/common/useDebounce';

/** A request list's search, filters (kept in the Redux `lists` slice under `listKey`) (Group By stays in the browser), status legend and sort. */
export function useRequestList<SortKey extends string>(listKey: string, defaultSort: SortKey) {
  const [searchText, setSearchText] = useListValue<string>(listKey, 'search', '');
  const search = useDebounce(searchText.trim());
  const [filters, setFilters] = useListValue<FilterValues>(listKey, 'filters', {});
  const [filterOpen, setFilterOpen] = useState(false);
  const [sort, setSort] = useListValue<{ key: SortKey; order: SortOrder }>(listKey, 'sort', { key: defaultSort, order: 'desc' });
  const { group_by: groupBy, ...serverFilters } = filters;
  return {
    searchText, setSearchText, search, filters, setFilters, filterOpen, setFilterOpen, sort, groupBy, serverFilters,
    toggleSort: (key: string) => setSort((previousSort) => (previousSort.key === key ? { key: previousSort.key, order: previousSort.order === 'asc' ? 'desc' : 'asc' } : { key: key as SortKey, order: 'asc' })),
    /** Status legend: picking the active status again clears it. */
    toggleStatus: (text: string) => setFilters(({ status, ...rest }) => (status === text ? rest : { ...rest, status: text })),
    removeFilter: (key: string) => setFilters(({ [key]: _, ...rest }) => rest),
  };
}
