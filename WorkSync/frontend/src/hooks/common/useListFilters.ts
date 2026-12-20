import { useEffect, useRef, useState } from 'react';
import { DEFAULT_PAGE_SIZE } from '@/constants/app';
import type { FilterValues } from '@/components/common/FilterDrawer';
import { useListValue } from '@/hooks/store/useListValue';

/** Runs `onChange` when `signature` changes (a filter, a search, a tab, the page size), but not when the page simply opens again with what was kept. */
export function useOnListChange(signature: string, onChange: () => void) {
  const lastSignature = useRef(signature);
  useEffect(() => {
    if (lastSignature.current === signature) return;
    lastSignature.current = signature;
    onChange();
  }, [signature]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Sends a list back to its first page when `signature` changes (see `useOnListChange`). */
export function useFirstPageOnChange(setPage: (page: number) => void, signature: string) {
  useOnListChange(signature, () => setPage(1));
}

/**
 * What every paged list shares (Leave, Assets ...): the Filter drawer's values, whether it is open, a chip toggle that sets (or, clicked again, clears) the same filter,
 * and the page (`initial` = the filters a list starts with, e.g. only the waiting requests). The filters, the page and the page size are kept in the Redux `lists` slice under
 * `listKey` (see `useListValue`), so they are still there when the person leaves the page and comes back. The page goes back to 1 when the filters, the page size or `resetKey`
 * (a tab, a search text) change, but not when the page simply opens again with what was kept.
 */
export function useListFilters(listKey: string, resetKey: string = '', initial: FilterValues = {}) {
  const [filters, setFilters] = useListValue<FilterValues>(listKey, 'filters', initial);
  const [filterOpen, setFilterOpen] = useState(false);
  const [page, setPage] = useListValue<number>(listKey, 'page', 1);
  const [perPage, setPerPage] = useListValue<number>(listKey, 'perPage', DEFAULT_PAGE_SIZE);
  useFirstPageOnChange(setPage, JSON.stringify([filters, perPage, resetKey]));
  const toggleFilter = (key: string, value: string) => setFilters((previous) => ({ ...previous, [key]: previous[key] === value ? undefined : value }));
  const removeFilter = (key: string) => setFilters((previous) => ({ ...previous, [key]: undefined }));
  /** The date range filter is one chip: removing it clears both ends. */
  const removeRange = (fromKey: string, toKey: string) => setFilters((previous) => ({ ...previous, [fromKey]: undefined, [toKey]: undefined }));
  return { filters, setFilters, filterOpen, setFilterOpen, page, setPage, perPage, setPerPage, toggleFilter, removeFilter, removeRange };
}
