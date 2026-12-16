import { fireEvent, render as rtlRender, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { RecruitmentFormDialog } from '@/modules/recruitment/submodules/recruitments/components/RecruitmentFormDialog';
import type { Recruitment } from '@/modules/recruitment';

const state = vi.hoisted(() => ({
  create: vi.fn(), update: vi.fn(), manage: true, savedStages: [] as unknown[],
  options: {
    jobs: [{ id: 9, title: 'Backend Engineer', vacancies: 2, closing_date: '2027-03-01', is_published: true }, { id: 12, title: 'QA Engineer', vacancies: 3, closing_date: '2027-06-30', is_published: false }],
    stage_templates: [{ name: 'Applied', stage_type: 'initial' }, { name: 'Interview', stage_type: 'interview' }, { name: 'Hired', stage_type: 'hired' }],
  },
}));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => state.manage || key !== 'recruitment.recruitment.manage' }),
}));
vi.mock('@/hooks/queries/recruitment/useRecruitments', () => ({
  useRecruitmentMutations: () => ({
    create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false },
    createStage: { mutate: vi.fn(), isPending: false }, updateStage: { mutate: vi.fn(), isPending: false },
  }),
  useRecruitmentFormOptions: () => ({ data: state.options, isPending: false }),
  useRecruitmentStages: (id: number | null) => ({ data: id === null ? undefined : state.savedStages, isPending: false }),
  useStageUsage: () => ({ data: undefined, isPending: false }),
  useStageManagerCandidates: () => ({ data: [] }),
}));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({ usePickerEmployees: () => [] }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({
  useEmployeeLookups: () => ({ data: { departments: [], jobPositions: [], jobRoles: [], shifts: [], employeeTypes: [], workTypes: [], companies: [] } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const onClose = vi.fn();
const RECRUITMENT: Recruitment = {
  id: 1, open_job_id: 9, open_job_title: 'Backend Engineer', open_job_is_published: true, open_job_vacancies: 2, open_job_closing_date: '2027-03-01', open_job_status: 'open', title: 'Backend Engineer',
  description: 'Hiring drive', start_date: '2027-02-01', status: 'open', closed_at: null, manager_ids: [], stage_count: 2, created_at: '',
};
const CREATE_TARGET = { mode: 'create' as const, job: { id: 9, title: 'Backend Engineer', vacancies: 2, closingDate: '2027-03-01' } };
const FROM_TAB = { mode: 'create' as const, job: null };
const TEMPLATE_STAGES = [
  { name: 'Applied', stage_type: 'initial', manager_ids: [] }, { name: 'Interview', stage_type: 'interview', manager_ids: [] }, { name: 'Hired', stage_type: 'hired', manager_ids: [] },
];
const SAVED_STAGES = [
  { id: 11, recruitment_id: 1, name: 'Applied', stage_type: 'initial', sequence: 1, manager_ids: [3], created_at: '' },
  { id: 12, recruitment_id: 1, name: 'Hired', stage_type: 'hired', sequence: 2, manager_ids: [], created_at: '' },
];

beforeEach(() => { vi.clearAllMocks(); state.manage = true; state.savedStages = SAVED_STAGES; });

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
    expect(screen.getByLabelText(/Vacancies/)).toHaveValue('2');
    expect(screen.getByLabelText(/Vacancies/)).toBeDisabled();
    expect(screen.getByLabelText(/Application Deadline/)).toHaveValue('Mar. 1, 2027');
    expect(screen.getByLabelText(/Application Deadline/)).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({
      title: 'Backend Engineer', description: null, start_date: expect.any(String), manager_ids: [], open_job_id: 9, stages: TEMPLATE_STAGES,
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
    expect(screen.getByLabelText(/Vacancies/)).toHaveValue('2');
    expect(screen.getByLabelText(/Vacancies/)).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({
      id: 1,
      body: {
        title: 'Backend Engineer', description: 'Hiring drive', start_date: '2027-02-01', manager_ids: [],
        stages: [{ id: 11, name: 'Applied', stage_type: 'initial', manager_ids: [3] }, { id: 12, name: 'Hired', stage_type: 'hired', manager_ids: [] }],
      },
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

describe('Open recruitment from the Recruitments tab (no job fixed)', () => {
  it('asks which job, offering only the open jobs that have no recruitment yet', async () => {
    render(<RecruitmentFormDialog target={FROM_TAB} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Open Job/ }));
    expect(await screen.findByRole('option', { name: 'Backend Engineer' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'QA Engineer (not published)' })).toBeInTheDocument();
    expect(screen.getAllByRole('option')).toHaveLength(2);
  });

  it('needs a job before saving', async () => {
    render(<RecruitmentFormDialog target={FROM_TAB} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose the open job to open a recruitment for')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('choosing a job fills the title, vacancies and the job\'s closing date, and sends that job', async () => {
    render(<RecruitmentFormDialog target={FROM_TAB} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Open Job/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'QA Engineer (not published)' }));
    expect(screen.getByLabelText(/Title/)).toHaveValue('QA Engineer');
    expect(screen.getByLabelText(/Vacancies/)).toHaveValue('3');
    expect(screen.getByLabelText(/Application Deadline/)).toHaveValue('Jun. 30, 2027');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith(expect.objectContaining({ open_job_id: 12, title: 'QA Engineer', stages: TEMPLATE_STAGES }), expect.anything());
  });

  it('keeps a title the person typed when they pick another job', async () => {
    render(<RecruitmentFormDialog target={FROM_TAB} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'Campus Hiring 2027');
    await userEvent.click(screen.getByRole('combobox', { name: /Open Job/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'QA Engineer (not published)' }));
    expect(screen.getByLabelText(/Title/)).toHaveValue('Campus Hiring 2027');
  });

  it('does not ask for a job when opened from a job\'s own panel', () => {
    render(<RecruitmentFormDialog target={CREATE_TARGET} onClose={onClose} />);
    expect(screen.queryByRole('combobox', { name: /Open Job/ })).not.toBeInTheDocument();
  });
});

describe('Pipeline stages inside the form', () => {
  it('starts from the Stage Templates when opening, and lists them', () => {
    render(<RecruitmentFormDialog target={CREATE_TARGET} onClose={onClose} />);
    expect(screen.getByText('Pipeline Stages (3)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Add Stage/ })).toBeInTheDocument();
  });

  it('a stage added here is sent with the recruitment, in the order of the list', async () => {
    render(<RecruitmentFormDialog target={CREATE_TARGET} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: /Add Stage/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Add Stage' });
    await userEvent.type(within(dialog).getByLabelText(/Stage Name/), 'Offer');
    await userEvent.click(within(dialog).getByRole('combobox', { name: /Stage Type/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Offer' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create.mock.calls[0]![0].stages.map((stage: { name: string }) => stage.name)).toEqual(['Applied', 'Interview', 'Hired', 'Offer']);
  });

  it('removing the Initial stage is refused: every new candidate starts in it', async () => {
    render(<RecruitmentFormDialog target={CREATE_TARGET} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Remove Applied' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Add an Initial stage: every new candidate starts in it.')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('keeps Save off while the saved stages load, and turns it on by itself once they arrive', () => {
    state.savedStages = undefined as unknown as unknown[];
    const target = { mode: 'edit' as const, recruitment: RECRUITMENT };
    const { rerender } = render(<RecruitmentFormDialog target={target} onClose={onClose} />);
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
    state.savedStages = SAVED_STAGES;
    rerender(<QueryClientProvider client={new QueryClient()}><RecruitmentFormDialog target={target} onClose={onClose} /></QueryClientProvider>);
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
    expect(screen.getByText('Pipeline Stages (2)')).toBeInTheDocument();
  });

  it('opens an existing recruitment with its saved stages, and a server message about the stages shows under the list', async () => {
    state.update.mockImplementation((_body: unknown, handlers: { onError: (error: Error) => void }) => handlers.onError(new ApiError('Please correct the highlighted fields', 409, { stages: '"Hired" still has 3 candidates in it, so it can\'t be removed.' })));
    render(<RecruitmentFormDialog target={{ mode: 'edit', recruitment: RECRUITMENT }} onClose={onClose} />);
    expect(screen.getByText('Pipeline Stages (2)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/"Hired" still has 3 candidates/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

