import { useState } from 'react';
import type { SortOrder } from '@/components/common/DataTable';
import type { FilterValues } from '@/components/common/FilterDrawer';
import { useDebounce } from '@/hooks/common/useDebounce';

/** A request list's search, filters (Group By stays in the browser), status legend and sort. */
export function useRequestList<SortKey extends string>(defaultSort: SortKey) {
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText.trim());
  const [filters, setFilters] = useState<FilterValues>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; order: SortOrder }>({ key: defaultSort, order: 'desc' });
  const { group_by: groupBy, ...serverFilters } = filters;
  return {
    searchText, setSearchText, search, filters, setFilters, filterOpen, setFilterOpen, sort, groupBy, serverFilters,
    toggleSort: (key: string) => setSort((s) => (s.key === key ? { key: s.key, order: s.order === 'asc' ? 'desc' : 'asc' } : { key: key as SortKey, order: 'asc' })),
    /** Status legend: picking the active status again clears it. */
    toggleStatus: (s: string) => setFilters(({ status, ...rest }) => (status === s ? rest : { ...rest, status: s })),
    removeFilter: (key: string) => setFilters(({ [key]: _, ...rest }) => rest),
  };
}
