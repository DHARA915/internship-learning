import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectDashboardPage from '@/modules/project/submodules/dashboard/pages/ProjectDashboardPage';
import type { ProjectDashboard } from '@/modules/project/submodules/dashboard/types/dashboard.types';

const state = vi.hoisted(() => ({ grants: {} as Record<string, string>, live: vi.fn(), data: null as ProjectDashboard | null, isPending: false, isError: false, view: null as string | null }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => key in state.grants, scopeOf: (key: string) => state.grants[key] ?? null }),
}));
vi.mock('@/hooks/queries/project/useProjectDashboard', () => ({
  useProjectDashboard: (view: string) => { state.view = view; return { data: state.data, isPending: state.isPending, isError: state.isError, error: null, refetch: vi.fn() }; },
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('@/components/common/dashboard', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  SeriesChart: () => <div>series</div>, DonutChart: () => <div>donut</div>,
}));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider>);
const MANAGER = { 'project.dashboard.view': 'own', 'project.project.create': 'own' };

const DATA: ProjectDashboard = {
  view: 'own',
  today: '2026-12-15',
  projects: { active: 2, total: 3 },
  tasks: { total: 10, done: 4 },
  overdue_tasks: 5,
  hours_logged: { this_month: 12, total: 48 },
  task_status: [{ status: 'todo', count: 3 }, { status: 'done', count: 4 }],
  year: { year: 2026, hours_by_month: [{ month: 12, hours: 12 }] },
  upcoming_milestones: [{ id: 1, title: 'Beta release', project_title: 'Website Redesign', due_date: '2027-03-01' }],
  overdue_task_list: [{ id: 7, title: 'Rebuild the careers page', project_title: 'Website Redesign', due_date: '2027-02-01' }],
};

beforeEach(() => { vi.clearAllMocks(); state.grants = { 'project.dashboard.view': 'own' }; state.data = { ...DATA }; state.isPending = false; state.isError = false; });

describe('Project → Dashboard', () => {
  it('shows the stat cards and follows the project live topic', () => {
    render(<ProjectDashboardPage />);
    expect(screen.getByText('Active Projects')).toBeInTheDocument();
    expect(screen.getByText('2', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByText('Tasks')).toBeInTheDocument();
    expect(screen.getAllByText('Overdue Tasks').length).toBeGreaterThan(0);
    expect(screen.getByText('Hours Logged')).toBeInTheDocument();
    expect(state.live).toHaveBeenCalledWith('project', ['project']);
  });

  it('lists the upcoming milestones and overdue tasks', () => {
    render(<ProjectDashboardPage />);
    expect(screen.getByText('Beta release')).toBeInTheDocument();
    expect(screen.getByText('Rebuild the careers page')).toBeInTheDocument();
  });

  it('shows a loader while pending', () => {
    state.isPending = true;
    state.data = null;
    render(<ProjectDashboardPage />);
    expect(screen.queryByText('Active Projects')).not.toBeInTheDocument();
  });

  it('an employee (no project.create) has no Team tab, and asks for "own"', () => {
    render(<ProjectDashboardPage />);
    expect(screen.queryByRole('tab', { name: /Team Dashboard/ })).not.toBeInTheDocument();
    expect(state.view).toBe('own');
  });

  it('a project manager gets a Team Dashboard tab and can switch to it', async () => {
    state.grants = { ...MANAGER };
    render(<ProjectDashboardPage />);
    expect(state.view).toBe('own');
    await userEvent.click(screen.getByRole('tab', { name: /Team Dashboard/ }));
    expect(state.view).toBe('team');
  });

  it('HR ("all" scope) has no tab at all', () => {
    state.grants = { 'project.dashboard.view': 'all', 'project.project.create': 'own' };
    render(<ProjectDashboardPage />);
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
  });
});
