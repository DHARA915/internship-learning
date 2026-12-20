import type { ReactElement } from 'react';
import { render as rtlRender, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { rootReducer } from '@/store/rootReducer';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LeaveTypesPage from '@/modules/leave/submodules/leave-types/pages/LeaveTypesPage';
import HolidaysPage from '@/modules/leave/submodules/holidays/pages/HolidaysPage';
import CompanyLeavesPage from '@/modules/leave/submodules/company-leaves/pages/CompanyLeavesPage';
import RestrictedLeavePage from '@/modules/leave/submodules/restricted-leave/pages/RestrictedLeavePage';

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);

const state = vi.hoisted(() => ({
  grants: new Set<string>(),
  inUse: { balance_count: 0, request_count: 0 },
  createType: vi.fn(), removeType: vi.fn(), setActive: vi.fn(), removeHoliday: vi.fn(), removeWeeklyOff: vi.fn(), removePeriod: vi.fn(),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: () => undefined }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => state.grants.has(key), scopeOf: () => 'all', employeeId: 9, isSelf: () => false, reaches: () => true }),
}));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({
  useEmployeeLookups: () => ({ data: { companies: [], departments: [{ id: 1, name: 'Engineering' }], jobPositions: [] } }),
  useScopedLookups: () => ({ data: { employees: [] } }),
}));
const LEAVE_TYPE = {
  id: 1, name: 'Annual Leave', payment: 'paid', total_days: 20, require_approval: true, require_attachment: false, exclude_company_leaves: true, exclude_holidays: true,
  max_days_per_request: null, reset_period: 'yearly', reset_month: 1, reset_day: 1, carryforward: 'none', carryforward_max: null, carryforward_expire_months: null, description: null, is_active: true,
  max_days_per_month: null, allow_half_day: true, min_notice_days: 0, eligible_gender: 'all', min_service_months: 0, attachment_after_days: null,
};
const HOLIDAY = { id: 3, name: 'Labour Day', start_date: '2027-05-01', end_date: '2027-05-01', is_recurring: true, is_for_all: true, company_id: null, company_name: null, description: null, days: 1, audience_count: 0 };
const WEEKLY_OFF = { id: 4, weekday: 7, week_of_month: null, company_id: null, company_name: null };
const PERIOD = { id: 5, title: 'Year end freeze', start_date: '2026-12-20', end_date: '2026-12-31', description: null, department_ids: [], job_position_ids: [], allowed_leave_type_ids: [], department_names: [], job_position_names: [], allowed_leave_type_names: [] };
const result = (data: unknown) => ({ data, isPending: false, isError: false, refetch: vi.fn() });
const mutation = (mutate: unknown) => ({ mutate, isPending: false });
vi.mock('@/hooks/queries/leave/useLeaveConfiguration', () => ({
  useLeaveTypes: () => result([{ ...LEAVE_TYPE, ...state.inUse }]),
  useLeaveTypeMutations: () => ({ create: mutation(state.createType), update: mutation(vi.fn()), setActive: mutation(state.setActive), remove: mutation(state.removeType) }),
  useLeaveTypeUsage: () => result({ record_label: LEAVE_TYPE.name, blocked: [], related: [{ key: 'restricted_periods', label: 'Restricted Periods', count: 0, items: [] }] }),
  useHolidays: () => result([HOLIDAY]),
  useHoliday: () => result(undefined),
  useHolidayUsage: () => result({ record_label: HOLIDAY.name, blocked: [], related: [{ key: 'audience', label: 'Audience', count: 0 }] }),
  useHolidayMutations: () => ({ create: mutation(vi.fn()), update: mutation(vi.fn()), remove: mutation(state.removeHoliday) }),
  useCompanyLeaves: () => result([WEEKLY_OFF]),
  useCompanyLeaveMutations: () => ({ create: mutation(vi.fn()), update: mutation(vi.fn()), remove: mutation(state.removeWeeklyOff) }),
  useRestrictedPeriods: () => result([PERIOD]),
  useRestrictedPeriodUsage: () => result({ record_label: PERIOD.title, blocked: [], related: [{ key: 'departments', label: 'Departments', count: 0, items: [] }] }),
  useRestrictedPeriodMutations: () => ({ create: mutation(vi.fn()), update: mutation(vi.fn()), remove: mutation(state.removePeriod) }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

/** The row's name in the list (a name can also appear in a dialog, so take the first). */
const firstMatch = (text: string) => screen.getAllByText(text).at(0) as HTMLElement;
const show = (page: ReactElement) => render(<MemoryRouter>{page}</MemoryRouter>);
beforeEach(() => { vi.clearAllMocks(); state.grants = new Set(); state.inUse = { balance_count: 0, request_count: 0 }; });

/** [page, feature key, the row's name, how its Edit / Delete icons are labelled, the remove mock, the create dialog title] */
const PAGES = [
  { name: 'Leave Types', page: () => <LeaveTypesPage />, feature: 'leave_type', row: 'Annual Leave', remove: () => state.removeType, dialog: 'Create Leave Type', id: 1, confirm: /delete the leave type Annual Leave/, cascade: true },
  { name: 'Holidays', page: () => <HolidaysPage />, feature: 'holiday', row: 'Labour Day', remove: () => state.removeHoliday, dialog: 'Create Holiday', id: 3, confirm: /delete the holiday Labour Day/, cascade: true },
  { name: 'Company Leaves', page: () => <CompanyLeavesPage />, feature: 'company_leave', row: 'Every Sunday', remove: () => state.removeWeeklyOff, dialog: 'Create Weekly Off', id: 4, confirm: /delete the weekly off Every Sunday/, cascade: false },
  { name: 'Restricted Leave', page: () => <RestrictedLeavePage />, feature: 'restricted_period', row: 'Year end freeze', remove: () => state.removePeriod, dialog: 'Create Restricted Leave Period', id: 5, confirm: /delete the restricted leave period Year end freeze/, cascade: true },
] as const;

describe.each(PAGES)('$name page, by role', ({ name, page, feature, row, remove, dialog, id, confirm, cascade }) => {
  it('a viewer reads the list and has no Create, Edit, Delete or Actions column', () => {
    state.grants = new Set([`leave.${feature}.view`]);
    show(page());
    expect(screen.getByRole('heading', { name })).toBeInTheDocument();
    expect(screen.getAllByText(row).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: /Create/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: new RegExp(`Edit ${row}`) })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: new RegExp(`Delete ${row}`) })).not.toBeInTheDocument();
    expect(screen.queryByRole('columnheader', { name: /Actions/ })).not.toBeInTheDocument();
  });

  it('Create opens its dialog for someone who may create', async () => {
    state.grants = new Set([`leave.${feature}.view`, `leave.${feature}.create`]);
    show(page());
    await userEvent.click(screen.getByRole('button', { name: /Create/ }));
    expect(screen.getByRole('dialog', { name: dialog })).toBeInTheDocument();
  });

  it('Edit opens the same dialog filled with the row', async () => {
    state.grants = new Set([`leave.${feature}.view`, `leave.${feature}.edit`]);
    show(page());
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`Edit ${row}`) }));
    expect(screen.getByRole('dialog', { name: dialog.replace('Create', 'Update') })).toBeInTheDocument();
  });

  it('Delete asks first, and only sends the request after "Delete"', async () => {
    state.grants = new Set([`leave.${feature}.view`, `leave.${feature}.delete`]);
    show(page());
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`Delete ${row}`) }));
    if (cascade) {
      const confirmDialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
      expect(confirmDialog).toHaveTextContent(row);
      expect(remove()).not.toHaveBeenCalled();
      for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
      await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
      expect(remove()).toHaveBeenCalledWith(id, expect.anything());
      return;
    }
    expect(screen.getByText(confirm)).toBeInTheDocument();
    expect(remove()).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(remove()).toHaveBeenCalledWith(id, expect.anything());
  });
});

describe.each(PAGES)('$name details window', ({ page, feature, row, dialog, confirm, cascade }) => {
  const detailsName = (title: string) => new RegExp(`^${title}$`);
  it('clicking a row opens its details with ‹ › and no Edit or Delete for a viewer', async () => {
    state.grants = new Set([`leave.${feature}.view`]);
    show(page());
    await userEvent.click(firstMatch(row));
    expect(screen.getByRole('dialog', { name: detailsName(row) })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('Edit in the details opens the same form, filled', async () => {
    state.grants = new Set([`leave.${feature}.view`, `leave.${feature}.edit`]);
    show(page());
    await userEvent.click(firstMatch(row));
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    expect(screen.getByRole('dialog', { name: dialog.replace('Create', 'Update') })).toBeInTheDocument();
  });

  it('Delete in the details asks first', async () => {
    state.grants = new Set([`leave.${feature}.view`, `leave.${feature}.delete`]);
    show(page());
    await userEvent.click(firstMatch(row));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    if (cascade) {
      expect(await screen.findByRole('dialog', { name: 'Delete Confirmation' })).toBeInTheDocument();
      return;
    }
    expect(screen.getByText(confirm)).toBeInTheDocument();
  });

  it('the row’s own action icons do not open the details', async () => {
    state.grants = new Set([`leave.${feature}.view`, `leave.${feature}.edit`]);
    show(page());
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`Edit ${row}`) }));
    expect(screen.queryByRole('dialog', { name: detailsName(row) })).not.toBeInTheDocument();
  });
});

describe('Leave Types', () => {
  it('makes a type nobody uses inactive from the switch in its row (with the edit permission) without deleting it', async () => {
    state.grants = new Set(['leave.leave_type.view', 'leave.leave_type.edit']);
    show(<LeaveTypesPage />);
    await userEvent.click(screen.getByRole('switch', { name: 'Make inactive Annual Leave' }));
    await waitFor(() => expect(state.setActive).toHaveBeenCalledWith({ id: 1, isActive: false }, expect.anything()));
    expect(state.removeType).not.toHaveBeenCalled();
  });

  it('making a type that balances and requests use inactive asks first, and says what keeps it', async () => {
    state.grants = new Set(['leave.leave_type.view', 'leave.leave_type.edit']);
    state.inUse = { balance_count: 29, request_count: 14 };
    show(<LeaveTypesPage />);
    await userEvent.click(screen.getByRole('switch', { name: 'Make inactive Annual Leave' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Annual Leave is used by 29 employee balances and 14 leave requests. They keep it and the history stays, but nobody can choose it for new leave or assign it. Make it inactive?');
    expect(state.setActive).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Yes, make inactive' }));
    expect(state.setActive).toHaveBeenCalledWith({ id: 1, isActive: false }, expect.anything());
  });

  it('sets a policy like "Menstrual Leave: 12 a year, 1 a month, women only" and sends every rule', async () => {
    state.grants = new Set(['leave.leave_type.view', 'leave.leave_type.create']);
    show(<LeaveTypesPage />);
    await userEvent.click(screen.getByRole('button', { name: /Create/ }));
    await userEvent.type(screen.getByLabelText(/^Leave Type/), 'Menstrual Leave');
    await userEvent.type(screen.getByLabelText('Days per Year'), '12');
    await userEvent.type(screen.getByLabelText('Days per Month'), '1');
    await userEvent.click(screen.getByRole('combobox', { name: /Open To/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Women only' }));
    await userEvent.click(screen.getByRole('switch', { name: 'Allow half days' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.createType).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Menstrual Leave', total_days: 12, max_days_per_month: 1, eligible_gender: 'female', allow_half_day: true, min_notice_days: 0, min_service_months: 0, attachment_after_days: null,
    }), expect.anything());
  });

  it('checks the monthly limit under its field: not more than the days per year, nor than a month has', async () => {
    state.grants = new Set(['leave.leave_type.view', 'leave.leave_type.create']);
    show(<LeaveTypesPage />);
    await userEvent.click(screen.getByRole('button', { name: /Create/ }));
    await userEvent.type(screen.getByLabelText(/^Leave Type/), 'Study Leave');
    await userEvent.type(screen.getByLabelText('Days per Year'), '12');
    await userEvent.type(screen.getByLabelText('Days per Month'), '13');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('Days per month cannot be more than days per year')).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText('Days per Year'));
    await userEvent.clear(screen.getByLabelText('Days per Month'));
    await userEvent.type(screen.getByLabelText('Days per Month'), '32');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByText('A month has at most 31 days')).toBeInTheDocument();
    expect(state.createType).not.toHaveBeenCalled();
  });

  it('an attachment is not needed by default, and the "longer than" days are asked only when that choice is made', async () => {
    state.grants = new Set(['leave.leave_type.view', 'leave.leave_type.create']);
    show(<LeaveTypesPage />);
    await userEvent.click(screen.getByRole('button', { name: /Create/ }));
    // A select shows the chosen option as its placeholder text.
    expect(screen.getByRole('combobox', { name: /Attachment/ })).toHaveAttribute('placeholder', 'Not needed');
    expect(screen.queryByLabelText(/Needed when Longer Than/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: /Attachment/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Only for long leave/ }));
    expect(screen.getByLabelText(/Needed when Longer Than/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('combobox', { name: /Attachment/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Always needed' }));
    expect(screen.queryByLabelText(/Needed when Longer Than/)).not.toBeInTheDocument();
  });

  it('"only when longer than" needs the number of days, then sends it; "always" sends no days', async () => {
    state.grants = new Set(['leave.leave_type.view', 'leave.leave_type.create']);
    show(<LeaveTypesPage />);
    await userEvent.click(screen.getByRole('button', { name: /Create/ }));
    await userEvent.type(screen.getByLabelText(/^Leave Type/), 'Sick Leave');
    await userEvent.click(screen.getByRole('combobox', { name: /Attachment/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Only for long leave/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter after how many days an attachment is needed (whole or half days)')).toBeInTheDocument();
    expect(state.createType).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText(/Needed when Longer Than/), '2');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.createType).toHaveBeenLastCalledWith(expect.objectContaining({ require_attachment: false, attachment_after_days: 2 }), expect.anything());
  });

  it('editing a type with no attachment rule opens on "Not needed"', async () => {
    state.grants = new Set(['leave.leave_type.view', 'leave.leave_type.edit']);
    show(<LeaveTypesPage />);
    await userEvent.click(screen.getByRole('button', { name: /Edit Annual Leave/ }));
    // A select shows the chosen option as its placeholder text.
    expect(screen.getByRole('combobox', { name: /Attachment/ })).toHaveAttribute('placeholder', 'Not needed');
  });

  it('shows what the type allows in plain words', () => {
    state.grants = new Set(['leave.leave_type.view']);
    show(<LeaveTypesPage />);
    expect(screen.getByText('20 days')).toBeInTheDocument();
    expect(screen.getByText('Every year on 1 January')).toBeInTheDocument();
    expect(screen.getAllByText('Everyone').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Any time').length).toBeGreaterThan(0);
  });
});

describe('Company Leaves', () => {
  it('reads the weekly off as a sentence', () => {
    state.grants = new Set(['leave.company_leave.view']);
    show(<CompanyLeavesPage />);
    expect(screen.getAllByText('Every Sunday').length).toBeGreaterThan(0);
  });
});

describe('a list keeps its search when the person leaves the page and comes back', () => {
  it('Holidays: the search text typed before opening another page is still in the box afterwards', async () => {
    state.grants = new Set(['leave.holiday.view']);
    const store = configureStore({ reducer: rootReducer });
    const open = () => rtlRender(<Provider store={store}><QueryClientProvider client={new QueryClient()}><MemoryRouter><HolidaysPage /></MemoryRouter></QueryClientProvider></Provider>);
    const first = open();
    await userEvent.type(screen.getByRole('searchbox'), 'labour');
    first.unmount();
    open();
    expect(screen.getByRole('searchbox')).toHaveValue('labour');
  });
});
