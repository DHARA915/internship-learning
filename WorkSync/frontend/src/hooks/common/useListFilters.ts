import { useEffect, useState } from 'react';
import { DEFAULT_PAGE_SIZE } from '@/constants/app';
import type { FilterValues } from '@/components/common/FilterDrawer';

/**
 * What every paged list shares (Leave, Assets ...): the Filter drawer's values, whether it is open, a chip toggle that sets (or, clicked again, clears) the same filter,
 * and the page (`initial` = the filters a list starts with, e.g. only the waiting requests). The page goes back to 1 when the filters, the page size or `resetKey` (a tab, a search text) change.
 */
export function useListFilters(resetKey: string = '', initial: FilterValues = {}) {
  const [filters, setFilters] = useState<FilterValues>(initial);
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(DEFAULT_PAGE_SIZE);
  useEffect(() => setPage(1), [filters, perPage, resetKey]);
  const toggleFilter = (key: string, value: string) => setFilters((previous) => ({ ...previous, [key]: previous[key] === value ? undefined : value }));
  const removeFilter = (key: string) => setFilters((previous) => ({ ...previous, [key]: undefined }));
  /** The date range filter is one chip: removing it clears both ends. */
  const removeRange = (fromKey: string, toKey: string) => setFilters((previous) => ({ ...previous, [fromKey]: undefined, [toKey]: undefined }));
  return { filters, setFilters, filterOpen, setFilterOpen, page, setPage, perPage, setPerPage, toggleFilter, removeFilter, removeRange };
}
