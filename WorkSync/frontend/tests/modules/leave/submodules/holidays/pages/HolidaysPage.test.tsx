import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import HolidaysPage from '@/modules/leave/submodules/holidays/pages/HolidaysPage';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

const state = vi.hoisted(() => ({
  grants: {} as Record<string, string>, rows: [] as unknown[], remove: vi.fn(),
  usage: { record_label: 'Labour Day', blocked: [], related: [{ key: 'audience', label: 'Audience', count: 2 }] } as unknown,
}));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => key in state.grants }) }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useEmployeeLookups: () => ({ data: undefined }) }));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({ usePickerEmployees: () => ({ data: undefined }) }));
vi.mock('@/hooks/queries/leave/useLeaveConfiguration', () => ({
  useHolidays: () => ({ data: state.rows, isPending: false, isError: false, error: null, refetch: vi.fn() }),
  useHoliday: () => ({ data: undefined, isLoading: false }),
  useHolidayUsage: () => ({ data: state.usage, isPending: false }),
  useHolidayMutations: () => ({
    create: { mutateAsync: vi.fn(), isPending: false },
    update: { mutateAsync: vi.fn(), isPending: false },
    remove: { mutate: state.remove, isPending: false },
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider>);

const HOLIDAY = {
  id: 3, name: 'Labour Day', start_date: '2026-05-01', end_date: '2026-05-01', is_recurring: true, is_for_all: false,
  company_id: null, company_name: null, description: null, days: 1, audience_count: 2,
};

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { [P.holiday.view]: 'all', [P.holiday.create]: 'all', [P.holiday.edit]: 'all', [P.holiday.delete]: 'all' };
  state.rows = [HOLIDAY];
});

describe('Holidays: delete-confirmation', () => {
  it('shows who a holiday applies to, and deletes once every acknowledgement is ticked', async () => {
    render(<HolidaysPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Labour Day' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('Labour Day');
    expect(dialog).toHaveTextContent('Audience : 2');
    const deleteButton = screen.getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    expect(state.remove).not.toHaveBeenCalled();
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    await userEvent.click(deleteButton);
    expect(state.remove).toHaveBeenCalledWith(3, expect.anything());
  });

  it('a viewer with only the view key has no Delete action', () => {
    state.grants = { [P.holiday.view]: 'all' };
    render(<HolidaysPage />);
    expect(screen.queryByRole('button', { name: 'Delete Labour Day' })).not.toBeInTheDocument();
  });
});
