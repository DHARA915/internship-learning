import { useEffect, useMemo } from 'react';
import { LOCKED_PROFILE_TAB, PROFILE_TABS } from '@/modules/employee';
import { orderColumns } from '@/components/common/ColumnChooser';
import { storage } from '@/services/storage';
import { STORAGE_KEYS } from '@/constants/storageKeys';
import { employeeProfileActions as A, OPTIONAL_PROFILE_TABS } from '@/store/slices/employee/employeeProfile.slice';
import { useAppDispatch, useAppSelector } from './useAppStore';

const locked = PROFILE_TABS.find((t) => t.id === LOCKED_PROFILE_TAB)!;
const optional = PROFILE_TABS.filter((t) => t.id !== LOCKED_PROFILE_TAB);

/** Profile tabs as the user arranged them (⋮ chooser) + the props the chooser needs. Saved in the browser. */
export function useProfileTabs() {
  const dispatch = useAppDispatch();
  const { hiddenTabs, tabOrder } = useAppSelector((s) => s.employeeProfile);
  useEffect(() => { storage.set(STORAGE_KEYS.employeeProfileTabs, { hiddenTabs, tabOrder }); }, [hiddenTabs, tabOrder]);

  return useMemo(() => {
    const ordered = orderColumns(optional.map((tab) => ({ key: tab.id, tab })), tabOrder).map((o) => o.tab);
    const visible = OPTIONAL_PROFILE_TABS.filter((id) => !hiddenTabs.includes(id));
    return {
      /** Tabs to render: About first, then the shown ones in the chosen order. */
      tabs: [locked, ...ordered.filter((t) => visible.includes(t.id))],
      chooser: {
        columns: ordered.map((t) => ({ key: t.id, header: t.label })),
        visible,
        locked: { key: locked.id, header: locked.label },
        onChange: (v: string[]) => dispatch(A.setVisibleTabs(v)),
        onReorder: (o: string[]) => dispatch(A.setTabOrder(o)),
        onReset: () => dispatch(A.resetTabs()),
      },
    };
  }, [hiddenTabs, tabOrder, dispatch]);
}
