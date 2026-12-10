import { useEffect, useState } from 'react';
import { DEFAULT_PAGE_SIZE } from '@/constants/app';
import { useDebounce } from '@/hooks/common/useDebounce';
import type { FilterValues } from '@/components/common/FilterDrawer';
import type { LeaveBalanceParams } from './leave.types';

/**
 * What the two balance lists (Leave Balance, Assigned Leave) share: the search box, the filter drawer's values, and the page; they become the request's
 * parameters. The page goes back to 1 whenever the search, the filters or the page size change (or the tab, `resetKey`).
 */
export function useBalanceListState(view: 'own' | 'team' | undefined, resetKey = '') {
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText, 300);
  const [filters, setFilters] = useState<FilterValues>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(DEFAULT_PAGE_SIZE);
  useEffect(() => setPage(1), [search, filters, perPage, resetKey]);
  const params: LeaveBalanceParams = { view, name_or_badge: search || filters.name_or_badge || undefined, leave_type_id: filters.leave_type_id || undefined, page, per_page: perPage };
  // A chip sets (or, clicked again, clears) the same filter the Filter drawer edits.
  const toggleFilter = (key: string, value: string) => setFilters((previous) => ({ ...previous, [key]: previous[key] === value ? undefined : value }));
  return { toggleFilter, searchText, setSearchText, filters, setFilters, filterOpen, setFilterOpen, page, setPage, perPage, setPerPage, params };
}
