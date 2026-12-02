import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/** Global UI state (client-only). Server data lives in TanStack Query, never here. */
export interface UiState {
  sidebarOpen: boolean; // mobile drawer
}

const initialState: UiState = { sidebarOpen: false };

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setSidebarOpen: (state, action: PayloadAction<boolean>) => { state.sidebarOpen = action.payload; },
    toggleSidebar: (state) => { state.sidebarOpen = !state.sidebarOpen; },
  },
});

export const { setSidebarOpen, toggleSidebar } = uiSlice.actions;
export default uiSlice.reducer;
