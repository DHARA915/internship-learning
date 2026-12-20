import { describe, expect, it } from 'vitest';

/**
 * A list remembers its search, filters, page, page size, sort and tab when the person opens a record or another page and comes back. Every list (Employees and Contracts
 * included) uses the one `lists` slice through `useListValue` / `useListFilters` / `useRecordList` (all keyed by `module.submodule`).
 * A page that keeps one of those values in plain `useState` loses it on the way out, so it is refused here. Each exception says why.
 */
const NOT_A_LIST_OF_RECORDS = new Set([
  'modules/payroll/submodules/configuration/components/SalaryComponentPicker.tsx', // a picker inside the structure form's dialog: starts empty each time it opens
  'modules/settings/components/SettingsLayout.tsx', // the Settings menu's own search box: not a list of records
  'modules/settings/submodules/roles/components/RoleEditor.tsx', // narrows the permission matrix of the role being edited
  'modules/recruitment/submodules/pipeline/components/PipelineColumn.tsx', // a search inside one card column of the board, gone with the card list
  'modules/project/submodules/board/components/BoardColumn.tsx', // a search inside one card column of the Board, gone with the card list
]);
const SOURCES = import.meta.glob<string>('../../src/modules/**/*.{ts,tsx}', { query: '?raw', import: 'default', eager: true });
const relative = (file: string) => file.replace('../../src/', '');
const LIST_STATE_NAMES = /const \[(searchText|search|filters|page|perPage|order|sort|chosenView|chosenTab|tab|filter),/;

describe('lists keep their state in the Redux lists slice', () => {
  it('no list keeps its search, filters, page, sort or tab in plain useState', () => {
    const offenders = Object.entries(SOURCES)
      .filter(([file, code]) => !relative(file).includes('.test.') && !NOT_A_LIST_OF_RECORDS.has(relative(file))
        && code.split('\n').some((line) => LIST_STATE_NAMES.test(line) && line.includes('useState')))
      .map(([file]) => relative(file));
    expect(offenders).toEqual([]);
  });

  it('every page that renders ListPage with a search box gets its text from the Redux lists slice ', () => {
    const offenders = Object.entries(SOURCES)
      .filter(([file, code]) => /<ListPage[\s<]/.test(code) && /searchText=|onSearch=/.test(code) && !NOT_A_LIST_OF_RECORDS.has(relative(file))
        && !/useListValue|useListFilters|useBalanceListState|useRequestList|useAppSelector/.test(code))
      .map(([file]) => relative(file));
    expect(offenders).toEqual([]);
  });
});
