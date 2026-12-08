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
    setSearch: (s, a: PayloadAction<string>) => { s.search = a.payload; s.page = 1; s.selectedIds = []; },
    setFilters: (s, a: PayloadAction<ContractFilters>) => { s.filters = a.payload; s.page = 1; s.selectedIds = []; },
    removeFilter: (s, a: PayloadAction<keyof ContractFilters>) => { delete s.filters[a.payload]; s.page = 1; s.selectedIds = []; },
    /** Quick status buttons (Terminated / Expired / Draft / Active) add or remove one status. */
    toggleStatus: (s, a: PayloadAction<string>) => {
      const list = (s.filters.contract_status ?? '').split(',').filter(Boolean);
      const next = list.includes(a.payload) ? list.filter((currentList) => currentList !== a.payload) : [...list, a.payload];
      if (next.length) s.filters.contract_status = next.join(','); else delete s.filters.contract_status;
      s.page = 1; s.selectedIds = [];
    },
    setPage: (s, a: PayloadAction<number>) => { s.page = a.payload; },
    setPerPage: (s, a: PayloadAction<number>) => { s.perPage = a.payload; s.page = 1; },
    toggleSort: (s, a: PayloadAction<ContractSortKey>) => {
      s.order = s.sort === a.payload && s.order === 'asc' ? 'desc' : 'asc';
      s.sort = a.payload;
    },
    setSelected: (s, a: PayloadAction<number[]>) => { s.selectedIds = a.payload; },
    toggleSelected: (s, a: PayloadAction<number>) => {
      s.selectedIds = s.selectedIds.includes(a.payload) ? s.selectedIds.filter((selectedId) => selectedId !== a.payload) : [...s.selectedIds, a.payload];
    },
    setVisibleColumns: (s, a: PayloadAction<string[]>) => { s.visibleColumns = a.payload; },
    setColumnOrder: (s, a: PayloadAction<string[]>) => { s.columnOrder = a.payload; },
    /** The signed-in user's saved columns. */
    loadColumns: (s, a: PayloadAction<ColumnLayout>) => { s.visibleColumns = a.payload.visibleColumns; s.columnOrder = a.payload.columnOrder; },
    resetColumns: (s) => { s.visibleColumns = DEFAULT_CONTRACT_COLUMNS; s.columnOrder = []; },
  },
});

export const contractListActions = slice.actions;
export default slice.reducer;
