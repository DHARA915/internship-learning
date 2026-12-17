import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ConfigurationPage from '@/modules/recruitment/submodules/configuration/pages/ConfigurationPage';

const state = vi.hoisted(() => ({
  grants: {} as Record<string, string>, rows: {} as Record<string, unknown[]>, list: vi.fn(), live: vi.fn(),
  create: vi.fn(), update: vi.fn(), remove: vi.fn(),
}));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => key in state.grants }),
}));
vi.mock('@/hooks/queries/recruitment/useRecruitmentLists', () => ({
  useRecruitmentList: (list: { name: string }, params: unknown) => { state.list(list.name, params); return { data: state.rows[list.name], isPending: false, isError: false, refetch: vi.fn() }; },
  useRecruitmentListMutations: () => ({
    create: { mutateAsync: state.create, isPending: false }, update: { mutateAsync: state.update, isPending: false }, remove: { mutateAsync: state.remove, isPending: false },
  }),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const VIEW = { 'recruitment.recruitment_config.view': 'all' };
const MANAGER = { ...VIEW, 'recruitment.recruitment_config.create': 'all', 'recruitment.recruitment_config.edit': 'all', 'recruitment.recruitment_config.delete': 'all' };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { ...MANAGER };
  state.rows = {
    sources: [{ id: 1, name: 'LinkedIn', is_active: true, created_at: '2027-01-05T09:00:00Z' }, { id: 2, name: 'Old Agency', is_active: false, created_at: '2027-01-06T09:00:00Z' }],
    'rejection-reasons': [{ id: 3, name: 'Not a culture fit', is_active: true, created_at: '2027-01-05T09:00:00Z' }],
    'stage-templates': [{ id: 4, name: 'Applied', stage_type: 'initial', sequence: 1, created_at: '2027-01-05T09:00:00Z' }, { id: 5, name: 'Interview', stage_type: 'interview', sequence: 3, created_at: '2027-01-05T09:00:00Z' }],
  };
  state.remove.mockResolvedValue(undefined);
  state.create.mockResolvedValue({ id: 9, name: 'Job Fair' });
});

describe('Recruitment → Configuration', () => {
  it('opens on Sources with the status of each one, and follows the recruitment live topic', () => {
    render(<ConfigurationPage />);
    expect(screen.getByText('LinkedIn')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Inactive')).toBeInTheDocument();
    expect(state.live).toHaveBeenCalledWith('recruitment', ['recruitment'], true);
  });

  it('has one tab per list', async () => {
    render(<ConfigurationPage />);
    await userEvent.click(screen.getByRole('tab', { name: 'Rejection Reasons' }));
    expect(screen.getByText('Not a culture fit')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Stage Templates' }));
    expect(screen.getByText('Applied')).toBeInTheDocument();
    expect(screen.getAllByText('Interview')).toHaveLength(2);
  });

  it('a viewer (HR executive) reads the lists but has no Create, Select, Edit or Delete', async () => {
    state.grants = { ...VIEW };
    render(<ConfigurationPage />);
    expect(screen.getByText('LinkedIn')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Create|Select|Edit|Delete/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Stage Templates' }));
    expect(screen.queryByRole('button', { name: /Create|Select|Edit|Delete/ })).not.toBeInTheDocument();
  });

  it('Create asks for the name and saves it active', async () => {
    render(<ConfigurationPage />);
    await userEvent.click(screen.getByRole('button', { name: /Create/ }));
    expect(screen.getByRole('dialog', { name: 'Create Source' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText(/Name/), 'Job Fair');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ name: 'Job Fair', is_active: true });
  });

  it('Edit opens the form filled in and saves the changes', async () => {
    render(<ConfigurationPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Edit Old Agency' }));
    expect(screen.getByLabelText(/Name/)).toHaveValue('Old Agency');
    await userEvent.type(screen.getByLabelText(/Name/), ' Ltd');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({ id: 2, body: { name: 'Old Agency Ltd', is_active: false } });
  });

  it('Delete asks first, then sends the request after "Delete"', async () => {
    render(<ConfigurationPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete LinkedIn' }));
    expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Are you sure you want to delete this source? This cannot be undone.');
    expect(state.remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(1);
  });

  it('searches the list by name', async () => {
    render(<ConfigurationPage />);
    await userEvent.type(screen.getByRole('searchbox'), 'Link');
    await vi.waitFor(() => expect(state.list).toHaveBeenLastCalledWith('sources', { search: 'Link', order: 'asc' }));
  });

  it('a stage is saved with its name and type — there is no order field, order is set by dragging rows', async () => {
    render(<ConfigurationPage />);
    await userEvent.click(screen.getByRole('tab', { name: 'Stage Templates' }));
    await userEvent.click(screen.getByRole('button', { name: /Create/ }));
    expect(screen.getByRole('dialog', { name: 'Create Stage Template' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Order/)).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Stage Name/), 'Task');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Stage Type is required')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('editing a stage opens it filled in, with no order field', async () => {
    render(<ConfigurationPage />);
    await userEvent.click(screen.getByRole('tab', { name: 'Stage Templates' }));
    await userEvent.click(screen.getByRole('button', { name: 'Edit Interview' }));
    expect(screen.getByLabelText(/Stage Name/)).toHaveValue('Interview');
    expect(screen.queryByLabelText(/Order/)).not.toBeInTheDocument();
  });
});
