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
    setVisibleTabs: (state, value: PayloadAction<string[]>) => { state.hiddenTabs = OPTIONAL_PROFILE_TABS.filter((id) => !value.payload.includes(id)); },
    setTabOrder: (state, value: PayloadAction<string[]>) => { state.tabOrder = value.payload; },
    resetTabs: (value) => { value.hiddenTabs = []; value.tabOrder = []; },
    /** The signed-in user's saved tabs (unknown ids dropped). */
    loadTabs: (state, value: PayloadAction<Partial<EmployeeProfileState> | null>) => { state.hiddenTabs = known(value.payload?.hiddenTabs); state.tabOrder = known(value.payload?.tabOrder); },
  },
});

export const employeeProfileActions = slice.actions;
export default slice.reducer;
