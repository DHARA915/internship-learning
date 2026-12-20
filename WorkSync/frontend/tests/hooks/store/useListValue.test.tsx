import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { describe, expect, it } from 'vitest';
import { rootReducer } from '@/store/rootReducer';
import { listsActions } from '@/store/slices/lists.slice';
import { useListValue } from '@/hooks/store/useListValue';
import { useListFilters } from '@/hooks/common/useListFilters';

const newStore = () => configureStore({ reducer: rootReducer });
const wrapperOf = (store: ReturnType<typeof newStore>) => ({ children }: { children: ReactNode }) => <Provider store={store}>{children}</Provider>;

describe('useListValue (a list keeps its search, filters and page in the Redux lists slice)', () => {
  it('is still there after the page is left and opened again', () => {
    const store = newStore();
    const first = renderHook(() => useListValue<string>('leave.holidays', 'search', ''), { wrapper: wrapperOf(store) });
    act(() => first.result.current[1]('christmas'));
    first.unmount();
    const second = renderHook(() => useListValue<string>('leave.holidays', 'search', ''), { wrapper: wrapperOf(store) });
    expect(second.result.current[0]).toBe('christmas');
  });

  it('starts from the initial value, and every list keeps its own values', () => {
    const store = newStore();
    const holidays = renderHook(() => useListValue<string>('leave.holidays', 'search', ''), { wrapper: wrapperOf(store) });
    const types = renderHook(() => useListValue<string>('leave.leave-types', 'search', 'start'), { wrapper: wrapperOf(store) });
    act(() => holidays.result.current[1]('new year'));
    expect(holidays.result.current[0]).toBe('new year');
    expect(types.result.current[0]).toBe('start');
  });

  it('accepts an update that is worked out from the previous value', () => {
    const store = newStore();
    const { result } = renderHook(() => useListValue<Record<string, string | undefined>>('assets.assets', 'filters', {}), { wrapper: wrapperOf(store) });
    act(() => result.current[1]((previous) => ({ ...previous, status: 'available' })));
    act(() => result.current[1]((previous) => ({ ...previous, category: '3' })));
    expect(result.current[0]).toEqual({ status: 'available', category: '3' });
  });

  it('is forgotten when the person signs out', () => {
    const store = newStore();
    const { result } = renderHook(() => useListValue<string>('leave.holidays', 'search', ''), { wrapper: wrapperOf(store) });
    act(() => result.current[1]('christmas'));
    act(() => { store.dispatch(listsActions.resetLists()); });
    expect(result.current[0]).toBe('');
  });

  it('works like useState when there is no store above it', () => {
    const { result } = renderHook(() => useListValue<number>('anywhere', 'page', 1));
    act(() => result.current[1](4));
    expect(result.current[0]).toBe(4);
  });
});

describe('useListFilters (filters, page and page size are kept; the page goes back to 1 only when they change)', () => {
  it('keeps the page the person was on when the list opens again, and returns to page 1 when a filter changes', () => {
    const store = newStore();
    const first = renderHook(() => useListFilters('payroll.payslips', 'text'), { wrapper: wrapperOf(store) });
    act(() => first.result.current.setPage(3));
    act(() => first.result.current.setFilters({ status: 'draft' }));
    expect(first.result.current.page).toBe(1);
    act(() => first.result.current.setPage(2));
    first.unmount();

    const second = renderHook(() => useListFilters('payroll.payslips', 'text'), { wrapper: wrapperOf(store) });
    expect(second.result.current.filters).toEqual({ status: 'draft' });
    expect(second.result.current.page).toBe(2);
    act(() => second.result.current.toggleFilter('status', 'draft'));
    expect(second.result.current.filters.status).toBeUndefined();
    expect(second.result.current.page).toBe(1);
  });

  it('returns to page 1 when the search text changes', () => {
    const store = newStore();
    const { result, rerender } = renderHook(({ text }) => useListFilters('assets.assets', text), { wrapper: wrapperOf(store), initialProps: { text: '' } });
    act(() => result.current.setPage(4));
    rerender({ text: 'laptop' });
    expect(result.current.page).toBe(1);
  });
});
