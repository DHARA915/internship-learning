import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import InterviewsPage from '@/modules/recruitment/submodules/interviews/pages/InterviewsPage';
import type { Interview } from '@/modules/recruitment';

const state = vi.hoisted(() => ({ grants: {} as Record<string, string>, rows: [] as Interview[], list: vi.fn(), remove: vi.fn(), cancel: vi.fn(), giveFeedback: vi.fn(), live: vi.fn() }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => key in state.grants }) }));
vi.mock('@/hooks/queries/recruitment/useInterviews', () => ({
  useInterviewAvailability: () => ({ data: { busy: [] } }),
  useInterviews: (params: unknown) => { state.list(params); return { data: { data: state.rows, total: state.rows.length, page: 1, per_page: 20 }, isPending: false, isError: false, refetch: vi.fn() }; },
  useInterviewMutations: () => ({
    create: { mutate: vi.fn(), isPending: false }, update: { mutate: vi.fn(), isPending: false }, remove: { mutate: state.remove, isPending: false }, cancel: { mutate: state.cancel, isPending: false },
    giveFeedback: { mutate: state.giveFeedback, isPending: false },
  }),
}));
vi.mock('@/hooks/queries/recruitment/useCandidates', () => ({ useCandidateFilterOptions: () => ({ data: { recruitments: [], sources: [] }, isPending: false }), useCandidates: () => ({ data: { data: [{ id: 1, name: 'Nina Patel', recruitment_title: 'Backend Engineer' }] }, isPending: false }) }));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({ usePickerEmployees: () => [{ id: 7, name: 'Daniel Nguyen' }] }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({
  useEmployeeLookups: () => ({ data: { departments: [], jobPositions: [], jobRoles: [], shifts: [], employeeTypes: [], workTypes: [], companies: [] } }),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const interview = (patch: object = {}): Interview => ({
  id: 1, candidate_id: 1, candidate_name: 'Nina Patel', candidate_email: 'nina@example.com', recruitment_title: 'Backend Engineer',
  scheduled_at: '2027-03-01T10:00', ends_at: '2027-03-01T11:00', mode: 'video', location: 'https://meet', status: 'scheduled',
  panelist_ids: [7, 8], panelist_names: 'Daniel Nguyen, Sam Lee', panelists: [{ employee_id: 7, employee_name: 'Daniel Nguyen' }, { employee_id: 8, employee_name: 'Sam Lee' }], feedbacks: [], feedback_count: 0, my_feedback: null, created_at: '', can: { edit: true, cancel: true, feedback: false, delete: true, see_all_feedback: true }, ...patch,
});
const HR = { 'recruitment.interview.view': 'all', 'recruitment.interview.create': 'all', 'recruitment.interview.edit': 'all', 'recruitment.interview.delete': 'all' };
const PANELIST = { 'recruitment.interview.view': 'own', 'recruitment.interview.edit': 'own' };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { ...HR };
  state.rows = [interview()];
});

describe('Interviews: HR', () => {
  it('shows every interview and offers Reschedule and Delete', () => {
    render(<InterviewsPage />);
    expect(screen.getByText('Nina Patel')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Reschedule interview for Nina Patel/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Delete interview for Nina Patel/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Give feedback/ })).not.toBeInTheDocument();
  });

  it('schedules an interview for any candidate from the page', async () => {
    render(<InterviewsPage />);
    await userEvent.click(screen.getByRole('button', { name: /Schedule Interview/ }));
    expect(await screen.findByRole('combobox', { name: /Candidate/ })).toBeInTheDocument();
  });

  it('cancels a scheduled interview with the cross icon, only after confirming', async () => {
    render(<InterviewsPage />);
    await userEvent.click(screen.getByRole('button', { name: /Cancel interview for Nina Patel/ }));
    expect(state.cancel).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, cancel it' }));
    expect(state.cancel).toHaveBeenCalledWith(1, expect.anything());
  });

  it('offers no cross on an interview that is already cancelled or completed', () => {
    state.rows = [interview({ status: 'completed', can: { edit: false, cancel: false, feedback: false, delete: true, see_all_feedback: true } })];
    render(<InterviewsPage />);
    expect(screen.queryByRole('button', { name: /Cancel interview/ })).not.toBeInTheDocument();
  });

  it('deletes an interview after confirming', async () => {
    render(<InterviewsPage />);
    await userEvent.click(screen.getByRole('button', { name: /Delete interview for Nina Patel/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(state.remove).toHaveBeenCalledWith(1, expect.anything());
  });
});

describe('Interviews: a panelist', () => {
  beforeEach(() => { state.grants = { ...PANELIST }; });

  it('offers Give Feedback instead of Reschedule or Delete', () => {
    state.rows = [interview({ can: { edit: false, cancel: false, feedback: true, delete: false } })];
    render(<InterviewsPage />);
    expect(screen.getByRole('button', { name: /Give feedback for Nina Patel/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Reschedule/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Delete interview/ })).not.toBeInTheDocument();
  });

  it('cannot give feedback on a cancelled interview', () => {
    state.rows = [interview({ status: 'cancelled', can: { edit: false, cancel: false, feedback: false, delete: false } })];
    render(<InterviewsPage />);
    expect(screen.queryByRole('button', { name: /Give feedback/ })).not.toBeInTheDocument();
  });
});

describe('Interviews: HR executive who is not on the panel', () => {
  it('can read the feedback but is never offered Give Feedback', () => {
    state.rows = [interview({ can: { edit: true, cancel: true, feedback: false, delete: false } })];
    render(<InterviewsPage />);
    expect(screen.queryByRole('button', { name: /Give feedback/ })).not.toBeInTheDocument();
  });

  it('is not offered Schedule Interview without the create permission', () => {
    state.grants = { 'recruitment.interview.view': 'all' };
    render(<InterviewsPage />);
    expect(screen.queryByRole('button', { name: /Schedule Interview/ })).not.toBeInTheDocument();
  });
});
