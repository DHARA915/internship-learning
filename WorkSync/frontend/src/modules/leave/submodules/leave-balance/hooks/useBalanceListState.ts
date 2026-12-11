import { useState } from 'react';
import { useDebounce } from '@/hooks/common/useDebounce';
import type { LeaveBalanceParams } from '../types/leaveBalance.types';
import { useListFilters } from '../../../shared/useListFilters';

/**
 * What the two balance lists (Leave Balance, Assigned Leave) share: a search box next to the common list filters; together they become the request's
 * parameters. The page goes back to 1 whenever the search, the filters or the page size change (or the tab, `resetKey`).
 */
export function useBalanceListState(view: 'own' | 'team' | undefined, resetKey = '') {
  const [searchText, setSearchText] = useState('');
  const search = useDebounce(searchText, 300);
  const list = useListFilters(`${resetKey}|${search}`);
  const params: LeaveBalanceParams = { view, name_or_badge: search || list.filters.name_or_badge || undefined, leave_type_id: list.filters.leave_type_id || undefined, page: list.page, per_page: list.perPage };
  return { ...list, searchText, setSearchText, params };
}
