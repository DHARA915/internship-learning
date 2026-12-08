import { useMemo } from 'react';
import { LOCKED_PROFILE_TAB, PROFILE_TABS } from '@/modules/employee';
import { orderColumns } from '@/components/common/ColumnChooser';
import { employeeProfileActions as A, OPTIONAL_PROFILE_TABS } from '@/store/slices/employee/employeeProfile.slice';
import { useAppDispatch, useAppSelector } from './useAppStore';

const locked = PROFILE_TABS.find((tab) => tab.id === LOCKED_PROFILE_TAB)!;
const optional = PROFILE_TABS.filter((tab) => tab.id !== LOCKED_PROFILE_TAB);

/** Profile tabs as the user arranged them (⋮ chooser) + the props the chooser needs. Saved per user by useUserPreferences. */
export function useProfileTabs() {
  const dispatch = useAppDispatch();
  const { hiddenTabs, tabOrder } = useAppSelector((state) => state.employeeProfile);

  return useMemo(() => {
    const ordered = orderColumns(optional.map((tab) => ({ key: tab.id, tab })), tabOrder).map((option) => option.tab);
    const visible = OPTIONAL_PROFILE_TABS.filter((id) => !hiddenTabs.includes(id));
    return {
      /** Tabs to render: About first, then the shown ones in the chosen order. */
      tabs: [locked, ...ordered.filter((profileTab) => visible.includes(profileTab.id))],
      chooser: {
        columns: ordered.map((profileTab) => ({ key: profileTab.id, header: profileTab.label })),
        visible,
        locked: { key: locked.id, header: locked.label },
        onChange: (values: string[]) => dispatch(A.setVisibleTabs(values)),
        onReorder: (values: string[]) => dispatch(A.setTabOrder(values)),
        onReset: () => dispatch(A.resetTabs()),
      },
    };
  }, [hiddenTabs, tabOrder, dispatch]);
}
