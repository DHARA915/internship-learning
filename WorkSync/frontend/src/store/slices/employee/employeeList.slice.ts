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
    setSearch: (s, a: PayloadAction<string>) => { s.search = a.payload; s.page = 1; s.selectedIds = []; },
    setFilters: (s, a: PayloadAction<EmployeeFilters>) => { s.filters = a.payload; s.page = 1; s.selectedIds = []; },
    removeFilter: (s, a: PayloadAction<keyof EmployeeFilters>) => { delete s.filters[a.payload]; s.page = 1; s.selectedIds = []; },
    setPage: (s, a: PayloadAction<number>) => { s.page = a.payload; },
    setPerPage: (s, a: PayloadAction<number>) => { s.perPage = a.payload; s.page = 1; },
    toggleSort: (s, a: PayloadAction<EmployeeSortKey>) => {
      s.order = s.sort === a.payload && s.order === 'asc' ? 'desc' : 'asc';
      s.sort = a.payload;
    },
    setViewMode: (s, a: PayloadAction<EmployeeViewMode>) => { s.viewMode = a.payload; },
    setSelected: (s, a: PayloadAction<number[]>) => { s.selectedIds = a.payload; },
    toggleSelected: (s, a: PayloadAction<number>) => {
      s.selectedIds = s.selectedIds.includes(a.payload) ? s.selectedIds.filter((selectedId) => selectedId !== a.payload) : [...s.selectedIds, a.payload];
    },
    setVisibleColumns: (s, a: PayloadAction<string[]>) => { s.visibleColumns = a.payload; },
    setColumnOrder: (s, a: PayloadAction<string[]>) => { s.columnOrder = a.payload; },
    /** The signed-in user's saved columns. */
    loadColumns: (s, a: PayloadAction<ColumnLayout>) => { s.visibleColumns = a.payload.visibleColumns; s.columnOrder = a.payload.columnOrder; },
    resetColumns: (s) => { s.visibleColumns = DEFAULT_EMPLOYEE_COLUMNS; s.columnOrder = []; },
  },
});

export const employeeListActions = slice.actions;
export default slice.reducer;
