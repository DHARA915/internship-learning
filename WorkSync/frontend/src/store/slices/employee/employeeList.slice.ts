import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { EmployeeFilters, EmployeeSortKey } from '@/modules/employee';
import { DEFAULT_PAGE_SIZE } from '@/constants/app';
import type { ColumnLayout } from '@/utils/columnLayout';

export type EmployeeViewMode = 'list' | 'card';

export const DEFAULT_EMPLOYEE_COLUMNS = ['email', 'phone', 'badge_id', 'job_position', 'department', 'shift', 'work_type',
  'employee_type', 'job_role', 'reporting_manager', 'company', 'date_joining'];

/** Employee list UI state: kept in Redux so it survives navigating to a profile / form and back. */
export interface EmployeeListState {
  search: string;
  filters: EmployeeFilters;
  page: number;
  perPage: number;
  sort: EmployeeSortKey;
  order: 'asc' | 'desc';
  viewMode: EmployeeViewMode;
  selectedIds: number[];
  visibleColumns: string[];
  /** Optional columns in display order (empty = configured order). */
  columnOrder: string[];
}

const initialState: EmployeeListState = {
  search: '', filters: {}, page: 1, perPage: DEFAULT_PAGE_SIZE, sort: 'badge_id', order: 'asc',
  viewMode: 'list', selectedIds: [],
  // The signed-in user's saved columns are loaded by useUserPreferences.
  visibleColumns: DEFAULT_EMPLOYEE_COLUMNS, columnOrder: [],
};

const slice = createSlice({
  name: 'employeeList',
  initialState,
  reducers: {
    setSearch: (state, value: PayloadAction<string>) => { state.search = value.payload; state.page = 1; state.selectedIds = []; },
    setFilters: (state, value: PayloadAction<EmployeeFilters>) => { state.filters = value.payload; state.page = 1; state.selectedIds = []; },
    removeFilter: (state, value: PayloadAction<keyof EmployeeFilters>) => { delete state.filters[value.payload]; state.page = 1; state.selectedIds = []; },
    setPage: (state, value: PayloadAction<number>) => { state.page = value.payload; },
    setPerPage: (state, value: PayloadAction<number>) => { state.perPage = value.payload; state.page = 1; },
    toggleSort: (state, value: PayloadAction<EmployeeSortKey>) => {
      state.order = state.sort === value.payload && state.order === 'asc' ? 'desc' : 'asc';
      state.sort = value.payload;
    },
    setViewMode: (state, value: PayloadAction<EmployeeViewMode>) => { state.viewMode = value.payload; },
    setSelected: (state, value: PayloadAction<number[]>) => { state.selectedIds = value.payload; },
    toggleSelected: (state, value: PayloadAction<number>) => {
      state.selectedIds = state.selectedIds.includes(value.payload) ? state.selectedIds.filter((selectedId) => selectedId !== value.payload) : [...state.selectedIds, value.payload];
    },
    setVisibleColumns: (state, value: PayloadAction<string[]>) => { state.visibleColumns = value.payload; },
    setColumnOrder: (state, value: PayloadAction<string[]>) => { state.columnOrder = value.payload; },
    /** The signed-in user's saved columns. */
    loadColumns: (state, value: PayloadAction<ColumnLayout>) => { state.visibleColumns = value.payload.visibleColumns; state.columnOrder = value.payload.columnOrder; },
    resetColumns: (value) => { value.visibleColumns = DEFAULT_EMPLOYEE_COLUMNS; value.columnOrder = []; },
  },
});

export const employeeListActions = slice.actions;
export default slice.reducer;
