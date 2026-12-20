import { describe, expect, it } from 'vitest';

/**
 * Lists are built once: a page or tab never renders `DataTable` itself, it gives its columns, rows and actions to the common `ListPage`
 * (title bar, search, filter, chips, grid, pagination). A status filter is the common `QuickFilters`, never hand-written buttons, a legend or a select.
 * Raw `<table>` is only for grids that are not lists of records; each one is listed here with why, so adding one shows in review.
 */
const RAW_TABLES = new Set([
  'modules/employee/submodules/work-schedules/components/ShiftRosterTab.tsx', // the roster planner: employees by days, not a list of records
  'modules/employee/submodules/employees/components/profile/StaticTab.tsx', // a placeholder profile tab with fixed headings and no rows yet
  'modules/settings/submodules/roles/components/RoleEditor.tsx', // the permission matrix of a role (features by actions)
]);
const SOURCES = import.meta.glob<string>('../../src/**/*.tsx', { query: '?raw', import: 'default', eager: true });
const relative = (file: string) => file.replace('../../src/', '');
const pageFiles = () => Object.keys(SOURCES).filter((file) => !/\.test\.tsx$/.test(file) && !relative(file).startsWith('components/'));
const codeOf = (file: string) => SOURCES[file] ?? '';

describe('lists use ListPage and QuickFilters', () => {
  it('no page, tab or panel renders DataTable directly (only components/common does)', () => {
    const offenders = pageFiles().filter((file) => /<DataTable[\s<]/.test(codeOf(file))).map(relative);
    expect(offenders).toEqual([]);
  });

  it('there is one list shell: nothing uses the removed SettingsListPanel / settings-list folder', () => {
    const users = Object.keys(SOURCES).filter((file) => /SettingsListPanel|components\/common\/settings-list/.test(codeOf(file))).map(relative);
    expect(users).toEqual([]);
  });

  it('raw <table> appears only in the listed grids that are not record lists', () => {
    const offenders = pageFiles().filter((file) => /<table[\s>]/.test(codeOf(file)) && !RAW_TABLES.has(relative(file))).map(relative);
    expect(offenders).toEqual([]);
  });

  it('the list of raw tables has no file that is gone or no longer has a <table>', () => {
    const stale = [...RAW_TABLES].filter((file) => !/<table[\s>]/.test(Object.entries(SOURCES).find(([name]) => relative(name) === file)?.[1] ?? ''));
    expect(stale).toEqual([]);
  });

  it('status filters are QuickFilters: no hand-written "Filter by status" group, no legend component', () => {
    const offenders = pageFiles().filter((file) => /aria-label="Filter by status"|StatusLegend/.test(codeOf(file))).map(relative);
    expect(offenders).toEqual([]);
  });

  it('bulk actions live in the Actions menu after Filter (BulkActionsMenu in the `toolbar` slot); the selection bar only counts and clears', () => {
    const offenders = pageFiles().filter((file) => /<\/SelectionBar>/.test(codeOf(file))).map(relative);
    expect(offenders).toEqual([]);
  });

  it('no page writes its own Actions dropdown: every list uses BulkActionsMenu', () => {
    const ALLOWED = new Set(['modules/employee/submodules/policies-discipline/components/faq/FaqTab.tsx']); // "Load FAQs": loads sample FAQs, not an action on ticked rows
    const offenders = pageFiles().filter((file) => /<Settings className="size-4" \/> Actions/.test(codeOf(file)) && !ALLOWED.has(relative(file))).map(relative);
    expect(offenders).toEqual([]);
  });
});
