import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MainDashboardPage from '@/modules/dashboard/pages/MainDashboardPage';
import type { MainDashboard } from '@/modules/dashboard/types/mainDashboard.types';
import { company, personal, team } from '../fixture';

const state = vi.hoisted(() => ({ data: undefined as MainDashboard | undefined, isLoading: false, error: null as Error | null, refetch: vi.fn(), live: vi.fn(), granted: [] as string[] }));
vi.mock('@/hooks/queries/dashboard/useMainDashboard', () => ({ useMainDashboard: () => state }));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (topic: string, _key: unknown, enabled: boolean) => { if (enabled) state.live(topic); } }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => state.granted.includes(key) }) }));

const show = (data: MainDashboard) => { state.data = data; render(<MemoryRouter><MainDashboardPage /></MemoryRouter>); };
const sections = () => screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
/** Every section and panel by its accessible name (a visible title may carry a count). */
const panels = () => screen.getAllByRole('region').map((region) => region.getAttribute('aria-label'));
const panel = (name: string) => within(screen.getByRole('region', { name }));

beforeEach(() => { vi.clearAllMocks(); state.data = undefined; state.isLoading = false; state.error = null; state.granted = []; });

describe('Main Dashboard page', () => {
  it('says it is loading, and offers Retry after a failure', async () => {
    state.isLoading = true;
    const { unmount } = render(<MemoryRouter><MainDashboardPage /></MemoryRouter>);
    expect(screen.getByRole('status', { name: 'Loading the dashboard' })).toBeInTheDocument();
    unmount();
    state.isLoading = false;
    state.error = new Error('Could not load the dashboard.');
    render(<MemoryRouter><MainDashboardPage /></MemoryRouter>);
    expect(screen.getByText('Could not load the dashboard.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(state.refetch).toHaveBeenCalled();
  });

  it('HR and admin: a section per module, with birthdays, holidays, who is on leave, departments and asset categories', () => {
    show(company);
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument();
    expect(sections()).toEqual(['Today & Coming Up', 'Attendance', 'Leave', 'People', 'Assets', 'Payroll', 'Recruitment', 'Projects']);
    expect(panels()).toEqual(expect.arrayContaining(['Employees by Department', 'Assets by Category', 'Asset Status', 'Leave by Type', 'Attendance Today', 'Payroll by Month', 'Hiring Pipeline', 'Tasks by Status']));
    expect(panel('On Leave Today').getByText('Priya Raman')).toBeInTheDocument();
    expect(panel('Upcoming Holidays').getByText('Christmas Day')).toBeInTheDocument();
    expect(panel('Upcoming Holidays').getByText('In 3 days')).toBeInTheDocument();
    expect(panel('New Employees').getByText('Nora New')).toBeInTheDocument();
    expect(panel('Upcoming Interviews').getByText('Cara Candidate')).toBeInTheDocument();
  });

  it('a birthday shows the day and month, never a year', () => {
    show(company);
    expect(panel('Upcoming Birthdays').getByText('Dec. 24 · Sales')).toBeInTheDocument();
    expect(panel('Upcoming Birthdays').getByText('In 2 days')).toBeInTheDocument();
    expect(panel('Upcoming Birthdays').queryByText(/\d{4}/)).not.toBeInTheDocument();
  });

  it('each waiting request links to the page where it is decided, and each section to its module', () => {
    show(company);
    expect(panel('Waiting for a Decision').getByRole('link', { name: /Leave Requests/ })).toHaveAttribute('href', '/leave/leave-requests');
    expect(screen.getByRole('link', { name: 'Open the Payroll dashboard' })).toHaveAttribute('href', '/payroll/dashboard');
  });

  it('a manager: the team and their own pay; no birthdays, stock, company payroll or recruitment', () => {
    show(team);
    expect(screen.getByRole('heading', { level: 1, name: 'Team Dashboard' })).toBeInTheDocument();
    expect(sections()).toEqual(['Today & Coming Up', 'Attendance', 'Leave', 'My Team', 'Assets', 'My Pay', 'Projects']);
    expect(panels()).toEqual(expect.arrayContaining(['Team by Job Position', 'Team Assets by Category', 'Held by the Team', 'My Net Pay by Month']));
    for (const hidden of ['Upcoming Birthdays', 'Asset Status', 'Assets by Category', 'Payroll by Month', 'Net Pay by Department', 'Hiring Pipeline']) expect(panels()).not.toContain(hidden);
  });

  it('an employee: only their own things, their week and what they hold', () => {
    show(personal);
    expect(screen.getByRole('heading', { level: 1, name: 'My Dashboard' })).toBeInTheDocument();
    expect(sections()).toEqual(['Today & Coming Up', 'Attendance', 'Leave', 'My Pay', 'Projects']);
    expect(panels()).toEqual(expect.arrayContaining(['My Requests', 'My Upcoming Leave', 'Upcoming Holidays', 'Assets With Me', 'My Hours, Last 14 Days', 'My Week', 'My Leave Balance']));
    for (const hidden of ['On Leave Today', 'New Employees', 'Upcoming Birthdays', 'Attendance Today']) expect(panels()).not.toContain(hidden);
    expect(panel('My Week').getByText('22:00 – 06:00')).toBeInTheDocument();
    expect(panel('My Week').getByText('Day Off')).toBeInTheDocument();
  });

  it('a module the viewer may not open has no section', () => {
    show({ ...personal, attendance: null, leave: null, assets: null, payroll: null, project: null });
    expect(sections()).toEqual(['Today & Coming Up']);
  });

  it('follows the live topics of the modules the viewer may open, and no others', () => {
    state.granted = ['attendance.dashboard.view', 'project.dashboard.view'];
    show(personal);
    expect([...new Set(state.live.mock.calls.map(([topic]) => topic as string))].sort()).toEqual(['attendance', 'project']);
  });
});
