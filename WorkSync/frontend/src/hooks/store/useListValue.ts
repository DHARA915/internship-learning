import { useCallback, useContext, useState, useSyncExternalStore } from 'react';
import { ReactReduxContext } from 'react-redux';
import { listsActions, type ListValue } from '@/store/slices/lists.slice';
import type { RootState } from '@/store';

type Setter<T> = (next: T | ((previous: T) => T)) => void;

/**
 * `useState` whose value lives in the Redux `lists` slice, so a list's search, filters, page, page size and tab are still there when the person opens a record or
 * another page and comes back (Employees and Contracts do the same with their own slices). `listKey` names the list (`module.submodule`, plus the tab or the
 * profile it sits in when one page shows several lists), `field` the value. `initial` is used only until the person has changed it.
 * `T` must be plain data (text, numbers, booleans, arrays and objects of them): the store is serialised. Without a store above it (a bare test render) it behaves exactly like `useState`.
 */
export function useListValue<T>(listKey: string, field: string, initial: T): [T, Setter<T>] {
  const store = useContext(ReactReduxContext)?.store;
  const [localValue, setLocalValue] = useState<T>(initial);
  const subscribe = useCallback((listener: () => void) => (store ? store.subscribe(listener) : () => undefined), [store]);
  const read = useCallback((): T | undefined => (store ? ((store.getState() as RootState).lists.byList[listKey]?.[field] as T | undefined) : undefined), [store, listKey, field]);
  const stored = useSyncExternalStore(subscribe, read);
  const value = store ? (stored ?? initial) : localValue;

  const setValue = useCallback<Setter<T>>((next) => {
    if (!store) { setLocalValue(next); return; }
    const state = store.getState() as RootState;
    const current = (state.lists.byList[listKey]?.[field] as T | undefined) ?? initial;
    const resolved = typeof next === 'function' ? (next as (previous: T) => T)(current) : next;
    store.dispatch(listsActions.setListValue({ list: listKey, field, value: resolved as ListValue }));
  }, [store, listKey, field, initial]);

  return [value, setValue];
}
