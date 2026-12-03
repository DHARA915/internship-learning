import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/** Global UI state (client-only). Server data lives in TanStack Query, never here. */
export interface UiState {
  sidebarOpen: boolean; // mobile drawer
  /** Replaces the last breadcrumb (e.g. the open employee's name). */
  pageCrumb: string | null;
}

const initialState: UiState = { sidebarOpen: false, pageCrumb: null };

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setSidebarOpen: (state, action: PayloadAction<boolean>) => { state.sidebarOpen = action.payload; },
    toggleSidebar: (state) => { state.sidebarOpen = !state.sidebarOpen; },
    setPageCrumb: (state, action: PayloadAction<string | null>) => { state.pageCrumb = action.payload; },
  },
});

export const { setSidebarOpen, toggleSidebar, setPageCrumb } = uiSlice.actions;
export default uiSlice.reducer;
