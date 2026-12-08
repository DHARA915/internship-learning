import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { ContractFilters, ContractSortKey } from '@/modules/payroll';
import { DEFAULT_PAGE_SIZE } from '@/constants/app';
import type { ColumnLayout } from '@/utils/columnLayout';

export const DEFAULT_CONTRACT_COLUMNS = ['employee', 'contract_start_date', 'contract_end_date', 'wage_type', 'wage', 'filing_status', 'salary_structure', 'contract_status'];
/** Horilla opens Contracts showing Draft + Active. */
export const DEFAULT_CONTRACT_FILTERS: ContractFilters = { contract_status: 'draft,active' };

/** Contracts list UI state (kept in Redux so it survives opening a contract and coming back). */
export interface ContractListState {
  search: string;
  filters: ContractFilters;
  page: number;
  perPage: number;
  sort: ContractSortKey;
  order: 'asc' | 'desc';
  selectedIds: number[];
  visibleColumns: string[];
  /** Optional columns in display order (empty = configured order). */
  columnOrder: string[];
}

const initialState: ContractListState = {
  search: '', filters: DEFAULT_CONTRACT_FILTERS, page: 1, perPage: DEFAULT_PAGE_SIZE, sort: 'contract_start_date', order: 'desc',
  selectedIds: [],
  // The signed-in user's saved columns are loaded by useUserPreferences.
  visibleColumns: DEFAULT_CONTRACT_COLUMNS, columnOrder: [],
};

const slice = createSlice({
  name: 'contractList',
  initialState,
  reducers: {
    setSearch: (state, value: PayloadAction<string>) => { state.search = value.payload; state.page = 1; state.selectedIds = []; },
    setFilters: (state, value: PayloadAction<ContractFilters>) => { state.filters = value.payload; state.page = 1; state.selectedIds = []; },
    removeFilter: (state, value: PayloadAction<keyof ContractFilters>) => { delete state.filters[value.payload]; state.page = 1; state.selectedIds = []; },
    /** Quick status buttons (Terminated / Expired / Draft / Active) add or remove one status. */
    toggleStatus: (state, value: PayloadAction<string>) => {
      const list = (state.filters.contract_status ?? '').split(',').filter(Boolean);
      const next = list.includes(value.payload) ? list.filter((currentList) => currentList !== value.payload) : [...list, value.payload];
      if (next.length) state.filters.contract_status = next.join(','); else delete state.filters.contract_status;
      state.page = 1; state.selectedIds = [];
    },
    setPage: (state, value: PayloadAction<number>) => { state.page = value.payload; },
    setPerPage: (state, value: PayloadAction<number>) => { state.perPage = value.payload; state.page = 1; },
    toggleSort: (state, value: PayloadAction<ContractSortKey>) => {
      state.order = state.sort === value.payload && state.order === 'asc' ? 'desc' : 'asc';
      state.sort = value.payload;
    },
    setSelected: (state, value: PayloadAction<number[]>) => { state.selectedIds = value.payload; },
    toggleSelected: (state, value: PayloadAction<number>) => {
      state.selectedIds = state.selectedIds.includes(value.payload) ? state.selectedIds.filter((selectedId) => selectedId !== value.payload) : [...state.selectedIds, value.payload];
    },
    setVisibleColumns: (state, value: PayloadAction<string[]>) => { state.visibleColumns = value.payload; },
    setColumnOrder: (state, value: PayloadAction<string[]>) => { state.columnOrder = value.payload; },
    /** The signed-in user's saved columns. */
    loadColumns: (state, value: PayloadAction<ColumnLayout>) => { state.visibleColumns = value.payload.visibleColumns; state.columnOrder = value.payload.columnOrder; },
    resetColumns: (value) => { value.visibleColumns = DEFAULT_CONTRACT_COLUMNS; value.columnOrder = []; },
  },
});

export const contractListActions = slice.actions;
export default slice.reducer;
