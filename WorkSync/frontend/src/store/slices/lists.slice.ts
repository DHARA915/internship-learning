import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

/** What a list remembers: plain values only (text, numbers, filter objects), never a Date or a function, so the store stays serialisable. */
export type ListValue = string | number | boolean | null | ListValue[] | { [key: string]: ListValue | undefined };

/** The state of every list that has no slice of its own: one entry per list (`module.submodule`), one value per field (search, filters, page, perPage, tab ...). */
export interface ListsState {
  byList: Record<string, Record<string, ListValue | undefined>>;
}

const initialState: ListsState = { byList: {} };

const slice = createSlice({
  name: 'lists',
  initialState,
  reducers: {
    setListValue: (state, action: PayloadAction<{ list: string; field: string; value: ListValue }>) => {
      const { list, field, value } = action.payload;
      state.byList[list] = { ...state.byList[list], [field]: value };
    },
    /** Several fields of one list at once (the saved column layout of a person). */
    setListValues: (state, action: PayloadAction<{ list: string; values: Record<string, ListValue> }>) => {
      const { list, values } = action.payload;
      state.byList[list] = { ...state.byList[list], ...values };
    },
    /** Sign-out: the next person who signs in starts every list from scratch. */
    resetLists: () => initialState,
  },
});

export const listsActions = slice.actions;
export default slice.reducer;
