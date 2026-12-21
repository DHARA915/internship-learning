import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MainDashboardPage from '@/modules/dashboard/pages/MainDashboardPage';
import type { MainDashboard } from '@/modules/dashboard/types/mainDashboard.types';

const state = vi.hoisted(() => ({ data: undefined as MainDashboard | undefined, isLoading: false, error: null as Error | null, refetch: vi.fn() }));
vi.mock('@/hooks/queries/dashboard/useMainDashboard', () => ({ useMainDashboard: () => state }));

const renderPage = () => render(<MemoryRouter><MainDashboardPage /></MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  state.data = undefined; state.isLoading = false; state.error = null;
});

describe('Main Dashboard page', () => {
  it('shows a loading message while the data is on its way', () => {
    state.isLoading = true;
    renderPage();
    expect(screen.getByText('Loading…')).toBeInTheDocument();
  });

  it('shows the error message and a Retry button on failure', () => {
    state.error = new Error('Could not load the dashboard.');
    renderPage();
    expect(screen.getByText('Could not load the dashboard.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('company view: "Dashboard" title and a card per module', () => {
    state.data = { view: 'company', modules: [{ key: 'project', label: 'Active Projects', value: '4', hint: '2 overdue task(s)', to: '/project/dashboard' }] };
    renderPage();
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByText('Active Projects')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
  });

  it('team view: "Team Dashboard" title', () => {
    state.data = { view: 'team', modules: [] };
    renderPage();
    expect(screen.getByRole('heading', { name: 'Team Dashboard' })).toBeInTheDocument();
  });

  it('personal view: "My Dashboard" title', () => {
    state.data = { view: 'personal', modules: [] };
    renderPage();
    expect(screen.getByRole('heading', { name: 'My Dashboard' })).toBeInTheDocument();
  });
});
