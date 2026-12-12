import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RequestAllocationPage from '@/modules/assets/submodules/request-allocation/pages/RequestAllocationPage';

const state = vi.hoisted(() => ({
  grants: {} as Record<string, string>, mine: [] as unknown[], requests: [] as unknown[], returns: [] as unknown[], live: vi.fn(), mutate: vi.fn(), myParams: vi.fn(),
}));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => key in state.grants, employeeId: 3 }),
}));
const page = (rows: unknown[]) => ({ data: { data: rows, total: rows.length, page: 1, per_page: 20 }, isPending: false, isError: false, refetch: vi.fn() });
vi.mock('@/hooks/queries/assets/useRequestAllocation', () => ({
  useMyAssets: (params: unknown) => { state.myParams(params); return page(state.mine); }, useAssetRequests: () => page(state.requests), useAssetReturns: () => page(state.returns),
  useAskableCategories: () => ({ data: [{ id: 1, name: 'Laptop', available: 4 }], isPending: false }),
  useRequestAssetChoices: () => ({ data: [], isPending: false }), useAssetUnits: () => ({ data: [], isPending: false }),
  useRequestAllocationMutations: () => new Proxy({}, { get: () => ({ mutate: state.mutate, isPending: false }) }),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const PERSON = { id: 9, name: 'Hannah Kim', badge_id: 'EMP0009', photo_url: null };
const NO_CAN = { edit: false, delete: false, return: false, edit_return: false, delete_return: false };
const ALLOCATION = { id: 8, serial_no: 'LAP-001', asset_name: 'Dell Latitude 5440', assigned_at: '2026-12-02', image_url: null, returned_at: null };
const mine = (over: object) => ({
  id: 1, category_id: 1, category_name: 'Laptop', description: 'Slow laptop', status: 'requested', decided_by_name: null, decided_at: null, decision_reason: null,
  created_at: '2026-12-01T00:00:00Z', allocation: null, return: null, can: NO_CAN, ...over,
});
const EMPLOYEE = { 'asset.my_asset.view': 'own', 'asset.my_asset.create': 'own', 'asset.my_asset.edit': 'own', 'asset.my_asset.delete': 'own' };
const HR_MANAGER = { ...EMPLOYEE, 'asset.asset_request.view': 'all', 'asset.asset_request.approve': 'all', 'asset.return_request.view': 'all', 'asset.return_request.approve': 'all' };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { ...EMPLOYEE };
  state.mine = [];
  state.requests = [{ id: 7, employee: PERSON, category_id: 1, category_name: 'Laptop', available: 3, description: 'Slow laptop', status: 'requested', decided_by_name: null, decided_at: null, decision_reason: null, created_at: '2026-12-01T00:00:00Z', allocation: null, can: { approve: true, reject: true } }];
  state.returns = [{
    id: 6, allocation_id: 8, employee: PERSON, asset_name: 'Dell Latitude 5440', serial_no: 'LAP-001', assigned_at: '2026-12-02', return_condition: 'major', return_date: '2026-12-05', note: 'Cracked screen',
    image_url: null, status: 'requested', decision_reason: null, decided_by_name: null, decided_at: null, created_at: '2026-12-05T00:00:00Z', can: { approve: true, reject: true },
  }];
});

describe('Assets → Request and Allocation', () => {
  it('an employee sees only My Assets, with no tabs, and follows the assets live topic', () => {
    render(<RequestAllocationPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request' })).toBeInTheDocument();
    expect(state.live).toHaveBeenCalledWith('assets', ['assets'], true);
  });

  it('shows Requested, Confirmed and Return badges and offers only the actions the server allows', () => {
    state.mine = [
      mine({ id: 1, can: { ...NO_CAN, edit: true, delete: true } }),
      mine({ id: 2, status: 'approved', category_name: 'Laptop', allocation: { ...ALLOCATION, asset_name: 'MacBook Pro 14', serial_no: 'MBP-01' }, can: { ...NO_CAN, return: true } }),
      mine({ id: 3, status: 'approved', category_name: 'Monitor', allocation: { ...ALLOCATION, asset_name: 'Samsung Monitor', serial_no: 'MON-001' }, return: { id: 5, return_condition: 'healthy', return_date: '2026-12-05', note: null, image_url: null, status: 'requested', decision_reason: null, decided_by_name: null, decided_at: null, created_at: '' }, can: { ...NO_CAN, edit_return: true, delete_return: true } }),
    ];
    render(<RequestAllocationPage />);
    expect(screen.getAllByText('Requested').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Confirmed').length).toBeGreaterThan(0);
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Return MacBook Pro 14' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Return Samsung Monitor' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Monitor request' })).toBeInTheDocument();
  });

  it('Request asks for the category and a description (not an asset) and says what is missing', async () => {
    render(<RequestAllocationPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Request' }));
    const dialog = screen.getByRole('dialog', { name: 'Request an Asset' });
    expect(within(dialog).getByLabelText(/Asset Category/)).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Description/)).toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/^Asset$|Reason/)).not.toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Request' }));
    expect(await within(dialog).findByText('Choose an asset category')).toBeInTheDocument();
    expect(within(dialog).getByText('Enter a description of what you need and why')).toBeInTheDocument();
    expect(state.mutate).not.toHaveBeenCalled();
  });

  it('Return asks for the condition and shows the asset and serial number', async () => {
    state.mine = [mine({ id: 2, status: 'approved', allocation: ALLOCATION, can: { ...NO_CAN, return: true } })];
    render(<RequestAllocationPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Return Dell Latitude 5440' }));
    const dialog = screen.getByRole('dialog', { name: 'Return Asset' });
    expect(dialog).toHaveTextContent('Dell Latitude 5440 · LAP-001');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Return' }));
    expect(await within(dialog).findByText('Choose the condition it is returned in')).toBeInTheDocument();
    expect(state.mutate).not.toHaveBeenCalled();
  });

  it('HR manager gets the three tabs; an HR executive (view only) gets no decision buttons', async () => {
    state.grants = { ...HR_MANAGER };
    const { unmount } = render(<RequestAllocationPage />);
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual(['My Assets', 'Asset Requests', 'Return Requests']);
    await userEvent.click(screen.getByRole('tab', { name: 'Asset Requests' }));
    expect(screen.getByRole('button', { name: 'Give asset to Hannah Kim' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Give asset to Hannah Kim' }).className).toMatch(/bg-success/);
    expect(screen.getByRole('button', { name: 'Reject request of Hannah Kim' }).className).toMatch(/bg-destructive/);
    unmount();
    state.grants = { 'asset.asset_request.view': 'all' };
    state.requests = (state.requests as { can: object }[]).map((request) => ({ ...request, can: { approve: false, reject: false } }));
    render(<RequestAllocationPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.getByText('Hannah Kim (EMP0009)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Give asset|Reject request/ })).not.toBeInTheDocument();
  });

  it('Return Requests: the request status is a badge, the condition is text, and each row has green accept and red reject icons', async () => {
    state.grants = { ...HR_MANAGER };
    render(<RequestAllocationPage />);
    await userEvent.click(screen.getByRole('tab', { name: 'Return Requests' }));
    expect(screen.getByText('Major Damage')).toBeInTheDocument();
    const row = screen.getByText('Hannah Kim (EMP0009)').closest('tr')!;
    expect(within(row).getByText('Pending').className).toMatch(/\bbg-/);
    const accept = screen.getByRole('button', { name: 'Accept return of Hannah Kim' });
    const reject = screen.getByRole('button', { name: 'Reject return of Hannah Kim' });
    expect(accept.className).toMatch(/bg-success/);
    expect(reject.className).toMatch(/bg-destructive/);
  });

  it('accepting a return asks "Are you sure?" first and sends the accept after OK', async () => {
    state.grants = { ...HR_MANAGER };
    render(<RequestAllocationPage />);
    await userEvent.click(screen.getByRole('tab', { name: 'Return Requests' }));
    await userEvent.click(screen.getByRole('button', { name: 'Accept return of Hannah Kim' }));
    const confirm = screen.getByRole('alertdialog');
    expect(confirm).toHaveTextContent('The unit is marked Damaged and leaves stock.');
    expect(state.mutate).not.toHaveBeenCalled();
    await userEvent.click(within(confirm).getByRole('button', { name: 'Accept' }));
    expect(state.mutate).toHaveBeenCalledWith(6, expect.anything());
  });

  it('rejecting a return asks for a reason; an HR executive sees no accept or reject icons; a row still opens its details', async () => {
    state.grants = { ...HR_MANAGER };
    const { unmount } = render(<RequestAllocationPage />);
    await userEvent.click(screen.getByRole('tab', { name: 'Return Requests' }));
    await userEvent.click(screen.getByRole('button', { name: 'Reject return of Hannah Kim' }));
    expect(screen.getByLabelText(/Reject Reason/)).toBeInTheDocument();
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    await userEvent.click(screen.getByText('Hannah Kim (EMP0009)'));
    expect(screen.getByRole('dialog')).toHaveTextContent('Cracked screen');
    unmount();
    state.grants = { 'asset.return_request.view': 'all' };
    state.returns = (state.returns as { can: object }[]).map((row) => ({ ...row, can: { approve: false, reject: false } }));
    render(<RequestAllocationPage />);
    expect(screen.queryByRole('button', { name: /Accept return|Reject return/ })).not.toBeInTheDocument();
  });

  it('My Assets: only one quick filter is active at a time, and Return filters the returns', async () => {
    render(<RequestAllocationPage />);
    const pressed = () => screen.getAllByRole('button').filter((button) => button.getAttribute('aria-pressed') === 'true').map((button) => button.textContent?.trim());
    await userEvent.click(screen.getByRole('button', { name: /Return$/ }));
    expect(pressed()).toEqual(['Return']);
    expect(state.myParams).toHaveBeenLastCalledWith(expect.objectContaining({ status: undefined, return: 'any' }));
    await userEvent.click(screen.getByRole('button', { name: /Confirmed/ }));
    expect(pressed()).toEqual(['Confirmed']);
    expect(state.myParams).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'approved', return: undefined }));
    await userEvent.click(screen.getByRole('button', { name: /Confirmed/ }));
    expect(pressed()).toEqual([]);
  });
});
