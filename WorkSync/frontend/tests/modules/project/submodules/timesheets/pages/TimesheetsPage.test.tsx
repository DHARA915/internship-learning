import { render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import TimesheetsPage from '@/modules/project/submodules/timesheets/pages/TimesheetsPage';
import type { Timesheet } from '@/modules/project/submodules/timesheets/types/timesheet.types';

const state = vi.hoisted(() => ({ grants: {} as Record<string, string>, isSuperAdmin: false, rows: [] as Timesheet[], list: vi.fn(), remove: vi.fn(), live: vi.fn(), usage: undefined as unknown }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => key in state.grants, scopeOf: (key: string) => state.grants[key] ?? null, isSuperAdmin: state.isSuperAdmin }),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('@/hooks/queries/project/useTimesheets', () => ({
  useTimesheets: (params: unknown) => { state.list(params); return { data: { data: state.rows, total: state.rows.length, page: 1, per_page: 20 }, isPending: false, isError: false, refetch: vi.fn() }; },
  useTimesheetMutations: () => ({ create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, remove: { mutate: state.remove, isPending: false } }),
  useTimesheetUsage: () => ({ data: state.usage, isPending: false }),
}));
vi.mock('@/hooks/queries/project/useProjects', () => ({
  useProjects: () => ({ data: { data: [{ id: 9, title: 'Website Redesign' }], total: 1, page: 1, per_page: 100 } }),
}));
vi.mock('@/hooks/queries/project/useTasks', () => ({
  useTasks: () => ({ data: { data: [{ id: 5, title: 'Design the homepage', project_title: 'Website Redesign' }], total: 1, page: 1, per_page: 100 }, isPending: false }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const timesheet = (patch: object = {}): Timesheet => ({
  id: 1, task_id: 5, task_title: 'Design the homepage', project_id: 9, project_title: 'Website Redesign',
  employee_id: 3, employee_name: 'Hannah Kim', date: '2027-02-15', hours: 4, note: null, created_at: '2027-02-15T09:00:00Z',
  can: { edit: true, delete: true }, ...patch,
});
const MANAGER = { 'project.timesheet.view': 'all', 'project.timesheet.edit': 'all', 'project.timesheet.delete': 'all', 'project.project.view': 'all', 'project.task.view': 'all' };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { ...MANAGER };
  state.isSuperAdmin = false;
  state.rows = [timesheet(), timesheet({ id: 2, task_title: 'Rebuild the careers page', employee_name: 'Ahmed Hassan', hours: 2 })];
  state.usage = { record_label: 'Design the homepage — 2027-02-15', blocked: [], related: [] };
});

describe('Timesheets list', () => {
  it('shows every entry with the project it belongs to', () => {
    render(<TimesheetsPage />);
    const row = screen.getByText('Design the homepage').closest('tr')!;
    expect(within(row).getByText('Website Redesign')).toBeInTheDocument();
    expect(screen.getByText('Rebuild the careers page')).toBeInTheDocument();
  });

  it('follows the project live topic', () => {
    render(<TimesheetsPage />);
    expect(state.live).toHaveBeenCalledWith('project', ['project'], true);
  });

  it('has Log Time only with the create permission', () => {
    const { unmount } = render(<TimesheetsPage />);
    expect(screen.queryByRole('button', { name: /Log Time/ })).not.toBeInTheDocument();
    unmount();
    state.grants = { ...MANAGER, 'project.timesheet.create': 'all' };
    render(<TimesheetsPage />);
    expect(screen.getByRole('button', { name: /Log Time/ })).toBeInTheDocument();
  });

  it('a viewer with only the view key has no Edit or Delete', () => {
    state.grants = { 'project.timesheet.view': 'all', 'project.project.view': 'all', 'project.task.view': 'all' };
    render(<TimesheetsPage />);
    expect(screen.getByText('Design the homepage')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Edit|Delete)/ })).not.toBeInTheDocument();
  });

  it('Delete names the entry and deletes it once confirmed', async () => {
    render(<TimesheetsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete entry for Design the homepage' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('Design the homepage');
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(1, expect.anything());
  });

  it('clicking a row opens the details window', async () => {
    render(<TimesheetsPage />);
    await userEvent.click(screen.getByText('Design the homepage'));
    const dialog = screen.getByRole('dialog', { name: 'Design the homepage' });
    expect(within(dialog).getByText('Hannah Kim')).toBeInTheDocument();
  });

  it('a project manager gets a Team tab, asking the server for "team" once chosen', async () => {
    state.grants = { ...MANAGER, 'project.project.create': 'own' };
    render(<TimesheetsPage />);
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }));
    await userEvent.click(screen.getByRole('tab', { name: /Team/ }));
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'team' }));
  });

  it('whoever may view everyone\'s hours keeps the Team tab, even without managing projects; "own" alone has no tabs', () => {
    state.grants = { ...MANAGER };
    const { unmount } = render(<TimesheetsPage />);
    expect(screen.getByRole('tab', { name: /Team/ })).toBeInTheDocument();
    unmount();
    state.grants = { ...MANAGER, 'project.timesheet.view': 'own' };
    render(<TimesheetsPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
  });

  it('the Super Admin has no tab split', () => {
    state.grants = { ...MANAGER, 'project.project.create': 'all' };
    state.isSuperAdmin = true;
    render(<TimesheetsPage />);
    expect(screen.queryByRole('tab', { name: /Team/ })).not.toBeInTheDocument();
  });
});

describe('Timesheets list: embedded in an Employee profile', () => {
  it('has no tab split even for a project manager — it is always just "own"', () => {
    state.grants = { ...MANAGER, 'project.project.create': 'own' };
    render(<TimesheetsPage employeeId={9} />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(state.list).toHaveBeenLastCalledWith(expect.objectContaining({ view: 'own' }));
  });

  it('still logs, edits and deletes time, like the module\'s own "My Timesheets"', () => {
    state.grants = { ...MANAGER, 'project.timesheet.create': 'all' };
    render(<TimesheetsPage employeeId={9} />);
    expect(screen.getByRole('button', { name: /Log Time/ })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Edit/ })[0]).toBeInTheDocument();
  });
});
