import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { RecruitmentFormDialog } from '@/modules/recruitment/submodules/recruitments/components/RecruitmentFormDialog';
import type { Recruitment } from '@/modules/recruitment';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), manage: true }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => state.manage || key !== 'recruitment.recruitment.manage' }),
}));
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
  id: 1, open_job_id: 9, open_job_title: 'Backend Engineer', open_job_is_published: true, open_job_vacancies: 2, open_job_closing_date: '2027-03-01', open_job_status: 'open', title: 'Backend Engineer',
  description: 'Hiring drive', start_date: '2027-02-01', status: 'open', closed_at: null, manager_ids: [], stage_count: 2, created_at: '',
};
const CREATE_TARGET = { mode: 'create' as const, openJobId: 9, jobTitle: 'Backend Engineer', jobVacancies: 2, jobClosingDate: '2027-03-01' };

beforeEach(() => { vi.clearAllMocks(); state.manage = true; });

describe('Open recruitment', () => {
  it('shows what is missing under each field and sends nothing', async () => {
    render(<RecruitmentFormDialog target={CREATE_TARGET} onClose={onClose} />);
    await userEvent.clear(screen.getByLabelText(/Title/));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a title')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('starts prefilled from the job (title, vacancies and the job\'s own closing date, all disabled) and sends the exact payload', async () => {
    render(<RecruitmentFormDialog target={CREATE_TARGET} onClose={onClose} />);
    expect(screen.getByLabelText(/Title/)).toHaveValue('Backend Engineer');
    expect(screen.getByLabelText(/Vacancies/)).toHaveValue(2);
    expect(screen.getByLabelText(/Vacancies/)).toBeDisabled();
    expect(screen.getByLabelText(/Application Deadline/)).toHaveValue('Mar. 1, 2027');
    expect(screen.getByLabelText(/Application Deadline/)).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({
      title: 'Backend Engineer', description: null, start_date: expect.any(String), manager_ids: [], open_job_id: 9,
    }, expect.anything());
  });

  it('refuses a start date after the job\'s closing date and sends nothing', async () => {
    render(<RecruitmentFormDialog target={CREATE_TARGET} onClose={onClose} />);
    const start = screen.getByLabelText(/Start Date/);
    expect(start).toHaveAttribute('max', '2027-03-01');
    fireEvent.change(start, { target: { value: '2027-04-01' } });
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/closing date/)).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('shows the server\'s message under its field and stays open', async () => {
    state.create.mockImplementation((_body: unknown, handlers: { onError: (error: Error) => void }) => handlers.onError(new ApiError('Please correct the highlighted fields', 409, { title: 'This job already has an open recruitment.' })));
    render(<RecruitmentFormDialog target={CREATE_TARGET} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'X');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/already has an open recruitment/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('Recruitment managers', () => {
  it('an HR Manager (manage permission) chooses the recruitment managers', () => {
    render(<RecruitmentFormDialog target={CREATE_TARGET} onClose={onClose} />);
    expect(screen.getByText('Recruitment Managers')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Filter/ })).toBeInTheDocument();
  });

  it('anyone else sees them read-only, with why, and the managers are sent unchanged', async () => {
    state.manage = false;
    render(<RecruitmentFormDialog target={{ mode: 'edit', recruitment: { ...RECRUITMENT, manager_ids: [3, 4] } }} onClose={onClose} />);
    expect(screen.getByLabelText(/Recruitment Managers/)).toBeDisabled();
    expect(screen.getByText('Only an HR Manager or Admin can choose recruitment managers.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith(expect.objectContaining({ body: expect.objectContaining({ manager_ids: [3, 4] }) }), expect.anything());
  });
});

describe('Edit recruitment', () => {
  it('opens filled in, with vacancies shown from the job and disabled, and sends the full payload', async () => {
    render(<RecruitmentFormDialog target={{ mode: 'edit', recruitment: RECRUITMENT }} onClose={onClose} />);
    expect(screen.getByLabelText(/Title/)).toHaveValue('Backend Engineer');
    expect(screen.getByLabelText(/Vacancies/)).toHaveValue(2);
    expect(screen.getByLabelText(/Vacancies/)).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({
      id: 1,
      body: { title: 'Backend Engineer', description: 'Hiring drive', start_date: '2027-02-01', manager_ids: [] },
    }, expect.anything());
  });

  it('shows the status read-only, saying it follows the job, and never sends it', async () => {
    render(<RecruitmentFormDialog target={{ mode: 'edit', recruitment: { ...RECRUITMENT, status: 'closed', open_job_status: 'closed' } }} onClose={onClose} />);
    expect(screen.getByLabelText(/Status/)).toBeDisabled();
    expect(screen.getByLabelText(/Status/)).toHaveValue('Closed');
    expect(screen.getByText(/Follows the job "Backend Engineer"/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update.mock.calls[0]![0].body).not.toHaveProperty('status');
  });
});
