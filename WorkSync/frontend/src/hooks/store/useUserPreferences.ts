import { useEffect, useRef } from 'react';
import { useCurrentUser } from '@/hooks/queries/auth/useCurrentUser';
import { storage, userKey } from '@/services/storage';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { readColumnLayout } from '@/utils/columnLayout';
import { DEFAULT_EMPLOYEE_COLUMNS, employeeListActions } from '@/store/slices/employee/employeeList.slice';
import { DEFAULT_CONTRACT_COLUMNS, contractListActions } from '@/store/slices/payroll/contractList.slice';
import { employeeProfileActions } from '@/store/slices/employee/employeeProfile.slice';
import { useAppDispatch, useAppSelector } from './useAppStore';

/**
 * Each user's own list columns and profile tabs: loaded when someone signs in (also when the account
 * changes without a reload) and saved whenever they change. Kept in this browser, one set per user.
 */
export function useUserPreferences() {
  const userId = useCurrentUser().data?.user.id;
  const dispatch = useAppDispatch();
  const employees = useAppSelector((s) => s.employeeList);
  const contracts = useAppSelector((s) => s.contractList);
  const profile = useAppSelector((s) => s.employeeProfile);

  useEffect(() => {
    if (!userId) return;
    dispatch(employeeListActions.loadColumns(readColumnLayout(userKey(STORAGE_KEYS.employeeListColumns, userId), DEFAULT_EMPLOYEE_COLUMNS, DEFAULT_EMPLOYEE_COLUMNS)));
    dispatch(contractListActions.loadColumns(readColumnLayout(userKey(STORAGE_KEYS.contractListColumns, userId), DEFAULT_CONTRACT_COLUMNS, DEFAULT_CONTRACT_COLUMNS)));
    dispatch(employeeProfileActions.loadTabs(storage.get(userKey(STORAGE_KEYS.employeeProfileTabs, userId), null)));
  }, [userId, dispatch]);

  // Skips the render where the user changes: the store still holds the previous user's choice until the load above lands.
  const savedFor = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!userId) return;
    if (savedFor.current !== userId) { savedFor.current = userId; return; }
    storage.set(userKey(STORAGE_KEYS.employeeListColumns, userId), { visibleColumns: employees.visibleColumns, columnOrder: employees.columnOrder });
    storage.set(userKey(STORAGE_KEYS.contractListColumns, userId), { visibleColumns: contracts.visibleColumns, columnOrder: contracts.columnOrder });
    storage.set(userKey(STORAGE_KEYS.employeeProfileTabs, userId), { hiddenTabs: profile.hiddenTabs, tabOrder: profile.tabOrder });
  }, [userId, employees.visibleColumns, employees.columnOrder, contracts.visibleColumns, contracts.columnOrder, profile.hiddenTabs, profile.tabOrder]);
}
