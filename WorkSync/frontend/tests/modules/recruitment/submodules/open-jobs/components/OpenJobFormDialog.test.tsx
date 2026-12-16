import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { OpenJobFormDialog } from '@/modules/recruitment/submodules/open-jobs/components/OpenJobFormDialog';
import type { OpenJob } from '@/modules/recruitment';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), setPublished: vi.fn(), createLookup: vi.fn() }));
vi.mock('@/hooks/queries/recruitment/useOpenJobs', () => ({
  useOpenJobMutations: () => ({
    create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false }, setPublished: { mutate: state.setPublished, isPending: false },
  }),
}));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({
  useEmployeeLookups: () => ({ data: { departments: [{ id: 1, name: 'Engineering' }], jobPositions: [{ id: 2, name: 'Backend Developer', department_id: 1 }, { id: 3, name: 'Office Manager', department_id: 9 }] } }),
  useCreateLookup: () => ({ mutateAsync: state.createLookup }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
const JOB: OpenJob = {
  id: 5, title: 'Backend Engineer', code: 'JOB-0001', department_id: 1, department_name: 'Engineering', job_position_id: 2, job_position_name: 'Backend Developer',
  vacancies: 2, employment_type: 'full_time', location: 'Remote', experience_min: 1, experience_max: 4, salary_min: 800000, salary_max: 1400000, description: 'Build the API', requirements: 'Node, SQL',
  closing_date: '2027-03-01', status: 'draft', is_published: false, published_at: null, created_at: '',
};
const pick = async (name: RegExp, option: string) => { await userEvent.click(screen.getByRole('combobox', { name })); await userEvent.click(await screen.findByRole('option', { name: option })); };

beforeEach(() => vi.clearAllMocks());

describe('Create open job', () => {
  it('shows what is missing under each field and sends nothing', async () => {
    render(<OpenJobFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter the job title')).toBeInTheDocument();
    expect(screen.getByText('Choose the employment type')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('sends the exact payload: numbers as numbers, empty fields as null', async () => {
    render(<OpenJobFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Job Title/), '  Backend Engineer ');
    await pick(/Department/, 'Engineering');
    await pick(/Job Position/, 'Backend Developer');
    await pick(/Employment Type/, 'Full-Time');
    await userEvent.clear(screen.getByLabelText(/Vacancies/));
    await userEvent.type(screen.getByLabelText(/Vacancies/), '2');
    await userEvent.type(screen.getByLabelText(/Experience \(min, years\)/), '0');
    await userEvent.type(screen.getByLabelText(/Closing Date/), '2027-03-01');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({
      title: 'Backend Engineer', department_id: 1, job_position_id: 2, vacancies: 2, employment_type: 'full_time', status: 'draft',
      location: null, experience_min: 0, experience_max: null, salary_min: null, salary_max: null, description: null, requirements: null, closing_date: '2027-03-01',
    }, expect.anything());
  });

  it('lets only digits into vacancies, experience and salary, so "+", "-", "e" and "." never get saved as blank', async () => {
    render(<OpenJobFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Salary \(min\)/), '+1-2e3.5');
    expect(screen.getByLabelText(/Salary \(min\)/)).toHaveValue('1235');
    await userEvent.type(screen.getByLabelText(/Experience \(max, years\)/), '-5');
    expect(screen.getByLabelText(/Experience \(max, years\)/)).toHaveValue('5');
  });

  it('choosing a department narrows the job positions to it, and clears a position from another department', async () => {
    render(<OpenJobFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await pick(/Job Position/, 'Office Manager');
    await pick(/Department/, 'Engineering');
    expect(screen.queryByRole('option', { name: 'Office Manager' })).not.toBeInTheDocument();
  });

  it('the department and job position lists end with a create option, with what was typed', async () => {
    render(<OpenJobFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Department/ }));
    await userEvent.keyboard('Sales');
    await userEvent.click(await screen.findByText('Create department'));
    const dialog = await screen.findByRole('dialog', { name: 'Create Department' });
    expect(within(dialog).getByLabelText(/Department/)).toHaveValue('Sales');
  });

  it('shows the server\'s message under its field and stays open', async () => {
    state.create.mockImplementation((_body: unknown, handlers: { onError: (error: Error) => void }) => handlers.onError(new ApiError('Please correct the highlighted fields', 422, { title: 'A job with this title already exists.' })));
    render(<OpenJobFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Job Title/), 'X');
    await pick(/Employment Type/, 'Full-Time');
    await userEvent.type(screen.getByLabelText(/Experience \(min, years\)/), '0');
    await userEvent.type(screen.getByLabelText(/Closing Date/), '2027-03-01');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/already exists/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('Create open job: open & publish now', () => {
  it('is offered only to someone who may publish, and hides Status while it is on', async () => {
    const { rerender } = render(<OpenJobFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    expect(screen.queryByLabelText(/Open & Publish Now/)).not.toBeInTheDocument();

    rerender(<OpenJobFormDialog target={{ mode: 'create' }} canPublish onClose={onClose} />);
    expect(screen.getByLabelText('Status')).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(/Open & Publish Now/));
    expect(screen.queryByLabelText('Status')).not.toBeInTheDocument();
    expect(screen.getByText(/will open immediately/)).toBeInTheDocument();
  });

  it('creates the job as Open, then publishes it', async () => {
    state.create.mockImplementation((_body: unknown, handlers: { onSuccess: (job: { id: number; title: string; code: string }) => void }) =>
      handlers.onSuccess({ id: 7, title: 'Backend Engineer', code: 'JOB-0002' }));
    state.setPublished.mockImplementation((_input: unknown, handlers: { onSuccess: () => void }) => handlers.onSuccess());
    render(<OpenJobFormDialog target={{ mode: 'create' }} canPublish onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Job Title/), 'Backend Engineer');
    await pick(/Employment Type/, 'Full-Time');
    await userEvent.type(screen.getByLabelText(/Experience \(min, years\)/), '0');
    await userEvent.type(screen.getByLabelText(/Closing Date/), '2027-03-01');
    await userEvent.click(screen.getByLabelText(/Open & Publish Now/));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith(expect.objectContaining({ status: 'open' }), expect.anything());
    expect(state.setPublished).toHaveBeenCalledWith({ id: 7, isPublished: true }, expect.anything());
    expect(onClose).toHaveBeenCalled();
  });
});

describe('Description editor', () => {
  it('is the common rich-text editor with its formatting toolbar, filled in from the job', () => {
    render(<OpenJobFormDialog target={{ mode: 'edit', job: JOB }} onClose={onClose} />);
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveTextContent('Build the API');
    expect(screen.getByRole('toolbar', { name: 'Formatting' })).toBeInTheDocument();
  });
});

describe('Edit open job', () => {
  it('opens filled in and sends the full payload', async () => {
    render(<OpenJobFormDialog target={{ mode: 'edit', job: JOB }} onClose={onClose} />);
    expect(screen.getByLabelText(/Job Title/)).toHaveValue('Backend Engineer');
    await userEvent.type(screen.getByLabelText(/Job Title/), ' II');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({
      id: 5,
      body: {
        title: 'Backend Engineer II', department_id: 1, job_position_id: 2, vacancies: 2, employment_type: 'full_time', status: 'draft',
        location: 'Remote', experience_min: 1, experience_max: 4, salary_min: 800000, salary_max: 1400000, description: '<p>Build the API</p>', requirements: 'Node, SQL', closing_date: '2027-03-01',
      },
    }, expect.anything());
  });
});
