import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { TimesheetFormDialog } from '@/modules/project/submodules/timesheets/components/TimesheetFormDialog';
import type { Timesheet } from '@/modules/project';

const state = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), asked: vi.fn(), tasks: [] as object[] }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ employeeId: 3 }) }));
vi.mock('@/hooks/queries/project/useTimesheets', () => ({
  useTimesheetMutations: () => ({ create: { mutate: state.create, isPending: false }, update: { mutate: state.update, isPending: false } }),
}));
vi.mock('@/hooks/queries/project/useTasks', () => ({
  useTasks: (params: unknown) => { state.asked(params); return { data: { data: state.tasks, total: state.tasks.length, page: 1, per_page: 100 }, isPending: false }; },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const onClose = vi.fn();
const TIMESHEET: Timesheet = {
  id: 1, task_id: 5, task_title: 'Design the homepage', project_id: 9, project_title: 'Website Redesign',
  employee_id: 3, employee_name: 'Hannah Kim', date: '2027-02-15', hours: 4, note: 'Wireframes', created_at: '', can: { edit: true, delete: true },
};

beforeEach(() => { vi.clearAllMocks(); state.tasks = [{ id: 5, title: 'Design the homepage', project_title: 'Website Redesign' }]; });

describe('Log time', () => {
  it('defaults the date to today, and shows what is missing under the other fields', async () => {
    const today = new Date().toISOString().slice(0, 10);
    render(<TimesheetFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    expect(screen.getByLabelText(/Date/)).toHaveValue(today);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose the task this time was spent on')).toBeInTheDocument();
    expect(await screen.findByText('Enter the hours')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('asks only for the viewer\'s own tasks, and says so when there are none', () => {
    state.tasks = [];
    render(<TimesheetFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    expect(state.asked).toHaveBeenLastCalledWith(expect.objectContaining({ assignee_id: 3 }));
    expect(screen.getByPlaceholderText('No task is assigned to you yet')).toBeInTheDocument();
  });

  it('offers the tasks and sends the exact payload', async () => {
    render(<TimesheetFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Task/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Design the homepage/ }));
    await userEvent.clear(screen.getByLabelText(/Date/));
    await userEvent.type(screen.getByLabelText(/Date/), '2027-02-20');
    await userEvent.type(screen.getByLabelText(/Hours/), '4');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.create).toHaveBeenCalledWith({ date: '2027-02-20', hours: 4, note: null, task_id: 5 }, expect.anything());
  });

  it('refuses more than 24 hours', async () => {
    render(<TimesheetFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Hours/), '30');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a number between 0 and 24')).toBeInTheDocument();
    expect(state.create).not.toHaveBeenCalled();
  });

  it('shows the server\'s message under its field and stays open', async () => {
    state.create.mockImplementation((_body: unknown, handlers: { onError: (error: Error) => void }) => handlers.onError(new ApiError('Please correct the highlighted fields', 422, { hours: 'Enter a number between 0 and 24' })));
    render(<TimesheetFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('combobox', { name: /Task/ }));
    await userEvent.click(await screen.findByRole('option', { name: /Design the homepage/ }));
    await userEvent.clear(screen.getByLabelText(/Date/));
    await userEvent.type(screen.getByLabelText(/Date/), '2027-02-20');
    await userEvent.type(screen.getByLabelText(/Hours/), '4');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter a number between 0 and 24')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('Edit timesheet entry', () => {
  it('opens filled in, shows the task read-only, and sends the full payload', async () => {
    render(<TimesheetFormDialog target={{ mode: 'edit', timesheet: TIMESHEET }} onClose={onClose} />);
    expect(screen.getByLabelText(/Date/)).toHaveValue('2027-02-15');
    expect(screen.getByLabelText(/Hours/)).toHaveValue(4);
    expect(screen.getByLabelText(/Task/)).toHaveValue('Website Redesign — Design the homepage');
    expect(screen.getByLabelText(/Task/)).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update).toHaveBeenCalledWith({ id: 1, body: { date: '2027-02-15', hours: 4, note: 'Wireframes' } }, expect.anything());
  });

  it('never sends the task id', async () => {
    render(<TimesheetFormDialog target={{ mode: 'edit', timesheet: TIMESHEET }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.update.mock.calls[0]![0].body).not.toHaveProperty('task_id');
  });
});
