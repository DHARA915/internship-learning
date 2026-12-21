import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AssetHistoryPage from '@/modules/assets/submodules/asset-history/pages/AssetHistoryPage';

const state = vi.hoisted(() => ({ rows: [] as unknown[], params: vi.fn(), live: vi.fn() }));
vi.mock('@/hooks/queries/assets/useAssetHistory', () => ({
  useAssetHistory: (params: unknown) => { state.params(params); return { data: { data: state.rows, total: state.rows.length, page: 1, per_page: 20 }, isPending: false, isError: false, refetch: vi.fn() }; },
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const PERSON = { id: 9, name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null };

beforeEach(() => {
  vi.clearAllMocks();
  state.rows = [
    { id: 1, asset_id: 1, asset_name: 'Dell Latitude 5440', category_name: 'Laptop', serial_no: 'LAP-001', employee: PERSON, assigned_at: '2026-12-01', returned_at: null, return_condition: null },
    { id: 2, asset_id: 2, asset_name: 'MacBook Pro 14', category_name: 'Laptop', serial_no: 'MBP-01', employee: PERSON, assigned_at: '2026-09-01', returned_at: '2026-10-10', return_condition: 'minor' },
  ];
});

describe('Assets → Asset History', () => {
  it('shows None for a return that has not happened and the condition for one that has', () => {
    render(<AssetHistoryPage />);
    expect(screen.getByText('LAP-001')).toBeInTheDocument();
    expect(screen.getAllByText('None')).toHaveLength(2);
    expect(screen.getByText('Minor Damage')).toBeInTheDocument();
  });

  it('is read-only: no create, edit or delete, and it follows the assets live topic', () => {
    render(<AssetHistoryPage />);
    expect(screen.queryByRole('button', { name: /Create|Edit|Delete/ })).not.toBeInTheDocument();
    expect(state.live).toHaveBeenCalledWith('assets', ['assets'], true);
  });

  it('a quick filter chip filters by status, and a second click clears it', async () => {
    render(<AssetHistoryPage />);
    await userEvent.click(screen.getByRole('button', { name: /Returned/ }));
    expect(state.params).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'returned' }));
    await userEvent.click(screen.getByRole('button', { name: /Returned/ }));
    expect(state.params).toHaveBeenLastCalledWith(expect.objectContaining({ status: undefined }));
  });

  it('a row opens its details', async () => {
    render(<AssetHistoryPage />);
    await userEvent.click(screen.getByText('MBP-01'));
    expect(screen.getByRole('dialog')).toHaveTextContent('Minor Damage');
  });

  it('embedded in an Employee profile, asks the server for that one employee\'s history', () => {
    render(<AssetHistoryPage employeeId={9} />);
    expect(state.params).toHaveBeenLastCalledWith(expect.objectContaining({ employee_id: 9 }));
  });
});
