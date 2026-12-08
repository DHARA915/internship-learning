import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { LOCKED_PROFILE_TAB, PROFILE_TABS } from '@/modules/employee';

/** Tabs the user can hide / move (all but the locked "About"). */
export const OPTIONAL_PROFILE_TABS = PROFILE_TABS.map((tab) => tab.id).filter((id) => id !== LOCKED_PROFILE_TAB);

/**
 * Employee profile tab chooser (⋮). Hidden tabs are stored (not shown ones) so tabs added later appear by default.
 * Saved in the browser, like Horilla.
 */
export interface EmployeeProfileState {
  hiddenTabs: string[];
  /** Optional tabs in display order (empty = configured order). */
  tabOrder: string[];
}

const known = (ids: unknown) => (Array.isArray(ids) ? ids.filter((id): id is string => OPTIONAL_PROFILE_TABS.includes(id as string)) : []);
/** The signed-in user's saved tabs are loaded by useUserPreferences. */
const initialState: EmployeeProfileState = { hiddenTabs: [], tabOrder: [] };

const slice = createSlice({
  name: 'employeeProfile',
  initialState,
  reducers: {
    /** From the chooser's visible list. */
    setVisibleTabs: (s, a: PayloadAction<string[]>) => { s.hiddenTabs = OPTIONAL_PROFILE_TABS.filter((id) => !a.payload.includes(id)); },
    setTabOrder: (s, a: PayloadAction<string[]>) => { s.tabOrder = a.payload; },
    resetTabs: (s) => { s.hiddenTabs = []; s.tabOrder = []; },
    /** The signed-in user's saved tabs (unknown ids dropped). */
    loadTabs: (s, a: PayloadAction<Partial<EmployeeProfileState> | null>) => { s.hiddenTabs = known(a.payload?.hiddenTabs); s.tabOrder = known(a.payload?.tabOrder); },
  },
});

export const employeeProfileActions = slice.actions;
export default slice.reducer;
