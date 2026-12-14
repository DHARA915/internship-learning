import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { RecruitmentFormDialog } from '@/modules/recruitment/submodules/recruitments/components/RecruitmentFormDialog';
import type { Recruitment } from '@/modules/recruitment';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn() }));
vi.mock('@/hooks/queries/recruitment/useRecruitments', () => ({
  useRecruitmentMutations: () => ({ create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false } }),
}));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({ usePickerEmployees: () => [] }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({
  useEmployeeLookups: () => ({ data: { departments: [], jobPositions: [], jobRoles: [], shifts: [], employeeTypes: [], workTypes: [], companies: [] } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
const RECRUITMENT: Recruitment = {
  id: 1, open_job_id: 9, open_job_title: 'Backend Engineer', open_job_is_published: true, title: 'Backend Engineer - Round 1', description: 'Hiring drive', vacancies: 2,
  start_date: '2027-02-01', end_date: null, status: 'open', closed_at: null, manager_ids: [], stage_count: 2, created_at: '',
};

beforeEach(() => vi.clearAllMocks());

describe('Open recruitment', () => {
  it('shows what is missing under each field and sends nothing', async () => {
    render(<RecruitmentFormDialog target={{ mode: 'create', openJobId: 9, vacancies: 2 }} onClose={onClose} />);
    await userEvent.clear(screen.getByLabelText(/Title/));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a title')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('starts with the job\'s vacancies and sends the exact payload', async () => {
    render(<RecruitmentFormDialog target={{ mode: 'create', openJobId: 9, vacancies: 2 }} onClose={onClose} />);
    expect(screen.getByLabelText(/Vacancies/)).toHaveValue(2);
    await userEvent.type(screen.getByLabelText(/Title/), '  Backend Engineer - Round 1 ');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({
      title: 'Backend Engineer - Round 1', description: null, vacancies: 2, start_date: null, end_date: null, manager_ids: [], open_job_id: 9,
    }, expect.anything());
  });

  it('shows the server\'s message under its field and stays open', async () => {
    state.create.mockImplementation((_body: unknown, handlers: { onError: (error: Error) => void }) => handlers.onError(new ApiError('Please correct the highlighted fields', 409, { title: 'This job already has an open recruitment.' })));
    render(<RecruitmentFormDialog target={{ mode: 'create', openJobId: 9, vacancies: 2 }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'X');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/already has an open recruitment/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('Edit recruitment', () => {
  it('opens filled in, including status, and sends the full payload', async () => {
    render(<RecruitmentFormDialog target={{ mode: 'edit', recruitment: RECRUITMENT }} onClose={onClose} />);
    expect(screen.getByLabelText(/Title/)).toHaveValue('Backend Engineer - Round 1');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({
      id: 1,
      body: { title: 'Backend Engineer - Round 1', description: 'Hiring drive', vacancies: 2, start_date: '2027-02-01', end_date: null, manager_ids: [], status: 'open' },
    }, expect.anything());
  });
});
