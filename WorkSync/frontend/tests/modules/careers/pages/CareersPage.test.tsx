import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CareersPage from '@/modules/careers/pages/CareersPage';
import type { CareerOpening, CareerOpeningParams } from '@/modules/careers/types/careers.types';

const OPENING: CareerOpening = {
  id: 9, title: 'Backend Engineer - Round 1', description: 'Build and ship our API.', open_job_title: 'Backend Engineer',
  department_id: 1, department_name: 'Engineering', job_position_id: 2, job_position_name: 'Backend Developer',
  vacancies: 2, employment_type: 'full_time', location: 'Bengaluru', experience_min: 1, experience_max: 4, salary_min: 800000, salary_max: 1400000,
  requirements: 'Node.js', closing_date: null, created_at: '2027-01-14T09:00:00Z',
};

const state = vi.hoisted(() => ({ openings: [] as CareerOpening[], params: undefined as CareerOpeningParams | undefined }));
vi.mock('@/hooks/queries/careers/useCareerOpenings', () => ({
  useCareerOpenings: (params: CareerOpeningParams) => { state.params = params; return { data: { data: state.openings, total: state.openings.length, page: 1, per_page: 50 }, isLoading: false, isPending: false }; },
  useCareersLive: () => undefined,
  useApplyMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

beforeEach(() => { state.openings = [OPENING]; });

describe('CareersPage', () => {
  it('renders with no app layout (no sidebar) and shows the open roles', () => {
    render(<CareersPage />);
    expect(screen.getByRole('heading', { name: 'Join our team' })).toBeInTheDocument();
    expect(screen.getByText('Backend Engineer - Round 1')).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('shows an empty state when nothing is open', () => {
    state.openings = [];
    render(<CareersPage />);
    expect(screen.getByText('No open roles right now')).toBeInTheDocument();
  });

  it('searches by passing the typed text to the openings query', async () => {
    render(<CareersPage />);
    await userEvent.type(screen.getByPlaceholderText('Search by role or department'), 'engineer');
    expect(state.params?.search).toBe('engineer');
  });

  it('opens the apply dialog for the chosen opening', async () => {
    render(<CareersPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Apply Now' }));
    expect(screen.getByRole('heading', { name: /Apply — Backend Engineer - Round 1/ })).toBeInTheDocument();
  });

  it('View Details opens the opening in a drawer that slides in from the right, and Apply Now there opens the form', async () => {
    render(<CareersPage />);
    await userEvent.click(screen.getByRole('button', { name: 'View Details' }));
    const drawer = screen.getByRole('dialog', { name: 'Backend Engineer - Round 1' });
    expect(drawer).toHaveClass('right-0');
    expect(drawer).not.toHaveClass('left-0');
    await userEvent.click(within(drawer).getByRole('button', { name: 'Apply Now' }));
    expect(await screen.findByRole('heading', { name: /Apply — Backend Engineer - Round 1/ })).toBeInTheDocument();
  });

  it('closes the opening a visitor is reading when it is taken down meanwhile', async () => {
    const { rerender } = render(<CareersPage />);
    await userEvent.click(screen.getByText('Backend Engineer - Round 1'));
    expect(screen.getByRole('button', { name: /Apply/ })).toBeInTheDocument();
    state.openings = [];
    rerender(<CareersPage />);
    expect(screen.queryByRole('button', { name: /^Apply/ })).not.toBeInTheDocument();
  });

  it('shows a plain-text preview of a formatted description on the card, never its tags', () => {
    state.openings = [{ ...OPENING, description: '<p>Build the <strong>API</strong>.</p><ul><li>Ship</li></ul>' }];
    render(<CareersPage />);
    expect(screen.getByText('Build the API. Ship')).toBeInTheDocument();
    expect(screen.queryByText(/<p>/)).not.toBeInTheDocument();
  });
});
