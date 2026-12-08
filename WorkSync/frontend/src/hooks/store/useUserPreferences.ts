import { useEffect, useRef } from 'react';
import type { PayloadAction } from '@reduxjs/toolkit';
import { usePreference } from '@/hooks/queries/auth/usePreference';
import { PREFERENCE_KEYS } from '@/constants/storageKeys';
import { DEFAULT_EMPLOYEE_COLUMNS, employeeListActions } from '@/store/slices/employee/employeeList.slice';
import { DEFAULT_CONTRACT_COLUMNS, contractListActions } from '@/store/slices/payroll/contractList.slice';
import { OPTIONAL_PROFILE_TABS, employeeProfileActions } from '@/store/slices/employee/employeeProfile.slice';
import type { ColumnLayout } from '@/utils/columnLayout';
import { stableJson as json } from '@/utils/sameValue';
import { useAppDispatch, useAppSelector } from './useAppStore';

/**
 * Keeps one piece of the store in step with a saved preference: the saved value is loaded into the store
 * (on sign-in and when it arrives from the server), and only the user's own changes are saved.
 */
function useSyncedPreference<T>(key: string, inStore: T, defaults: T, normalize: (row: T) => T, load: (row: T) => PayloadAction<unknown>) {
  const dispatch = useAppDispatch();
  const [saved, save] = usePreference<T>(key);
  const target = normalize(saved ?? defaults);
  // Store contents just before a load was sent; the store change that follows is that load, not the user.
  const loadingFrom = useRef<string | null>(null);

  // Saved value → store.
  useEffect(() => {
    if (json(target) === json(inStore)) return;
    loadingFrom.current ??= json(inStore);
    dispatch(load(target));
  }, [json(target)]); // eslint-disable-line react-hooks/exhaustive-deps

  // Store → saved value.
  useEffect(() => {
    if (loadingFrom.current !== null) {
      if (json(inStore) !== loadingFrom.current) loadingFrom.current = null; // the load has landed
      return;
    }
    if (json(inStore) !== json(target)) save(inStore);
  }, [json(inStore)]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Each user's own list columns and profile tabs, saved in the database so they follow the user to any browser. */
export function useUserPreferences() {
  const employees = useAppSelector((state) => state.employeeList);
  const contracts = useAppSelector((state) => state.contractList);
  const profile = useAppSelector((state) => state.employeeProfile);

  useSyncedPreference(PREFERENCE_KEYS.employeeListColumns, { visibleColumns: employees.visibleColumns, columnOrder: employees.columnOrder },
    { visibleColumns: DEFAULT_EMPLOYEE_COLUMNS, columnOrder: [] }, (value) => columns(value, DEFAULT_EMPLOYEE_COLUMNS), employeeListActions.loadColumns);
  useSyncedPreference(PREFERENCE_KEYS.contractListColumns, { visibleColumns: contracts.visibleColumns, columnOrder: contracts.columnOrder },
    { visibleColumns: DEFAULT_CONTRACT_COLUMNS, columnOrder: [] }, (value) => columns(value, DEFAULT_CONTRACT_COLUMNS), contractListActions.loadColumns);
  useSyncedPreference(PREFERENCE_KEYS.employeeProfileTabs, { hiddenTabs: profile.hiddenTabs, tabOrder: profile.tabOrder },
    { hiddenTabs: [] as string[], tabOrder: [] as string[] },
    (value) => ({ hiddenTabs: known(value?.hiddenTabs, OPTIONAL_PROFILE_TABS, []), tabOrder: known(value?.tabOrder, OPTIONAL_PROFILE_TABS, []) }), employeeProfileActions.loadTabs);
}

/** Ids that still exist (a saved list may name a column or tab removed since). */
const known = (ids: unknown, all: string[], fallback = all) => (Array.isArray(ids) ? ids.filter((id): id is string => all.includes(id as string)) : fallback);
const columns = (columnLayout: ColumnLayout, all: string[]): ColumnLayout => ({ visibleColumns: known(columnLayout?.visibleColumns, all), columnOrder: known(columnLayout?.columnOrder, all, []) });
