import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { DisciplinaryFormDialog } from '@/modules/employee/submodules/policies-discipline/components/disciplinary/DisciplinaryFormDialog';

const state = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: () => false }) }));
vi.mock('@/hooks/queries/employee/useDisciplinaryActions', () => ({
  useDisciplinaryOptions: () => ({ data: {
    employees: [{ id: 3, name: 'Priya Raman', badge_id: 'EMP0003' }, { id: 9, name: 'Hannah Kim', badge_id: 'EMP0009' }],
    action_types: [{ id: 1, name: 'Warning', action_type: 'warning', block_login: false }, { id: 2, name: 'Suspension', action_type: 'suspension', block_login: true }],
  } }),
  useDisciplinaryMutations: () => ({ save: { mutateAsync: state.save, isPending: false } }),
}));
vi.mock('@/hooks/queries/employee/useConfiguration', () => ({ useConfigurationMutations: () => ({ create: { mutateAsync: vi.fn(), isPending: false }, update: { mutateAsync: vi.fn(), isPending: false } }) }));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useEmployeeLookups: () => ({ data: { departments: [], jobPositions: [], jobRoles: [], shifts: [], employeeTypes: [], workTypes: [], companies: [] } }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@tanstack/react-query', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), useQueryClient: () => ({ invalidateQueries: vi.fn() }) }));

const today = new Date().toLocaleDateString('en-CA');
const onClose = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.save.mockResolvedValue({}); });
const choose = async (name: RegExp, option: string | RegExp) => {
  await userEvent.click(screen.getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};
const fill = async (action: string) => {
  await choose(/Employees/, /Priya Raman/);
  await userEvent.keyboard('{Escape}');
  await choose(/Action/, action);
  await userEvent.type(screen.getByLabelText(/Description/), 'Late three days');
};

describe('Disciplinary action form', () => {
  it('says what is missing and sends nothing', async () => {
    render(<DisciplinaryFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose at least one employee')).toBeInTheDocument();
    expect(screen.getByText('Action is required')).toBeInTheDocument();
    expect(screen.getByText('Description is required')).toBeInTheDocument();
    expect(state.save).not.toHaveBeenCalled();
  });

  it('saves a warning for the chosen employee, today, with no suspension length', async () => {
    render(<DisciplinaryFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await fill('Warning');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledWith({
      id: undefined, file: null,
      input: { employee_ids: [3], action_type_id: 1, description: 'Late three days', start_date: today, unit_in: null, days: null, hours: null },
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('the day of the action is called Date, and it is required', async () => {
    render(<DisciplinaryFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    expect(screen.queryByLabelText(/Start date/i)).not.toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText(/^Date/));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Date is required')).toBeInTheDocument();
    expect(state.save).not.toHaveBeenCalled();
  });

  it('a suspension asks for its length: whole days from 1, or hours as HH:MM above 00:00', async () => {
    render(<DisciplinaryFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await fill('Suspension');
    await userEvent.clear(screen.getByLabelText(/^Days/));
    await userEvent.type(screen.getByLabelText(/^Days/), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter at least 1 day')).toBeInTheDocument();
    await choose(/Unit in/, 'Hours');
    await userEvent.clear(screen.getByLabelText(/^Hours/));
    await userEvent.type(screen.getByLabelText(/^Hours/), '00:00');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Enter more than 00:00')).toBeInTheDocument();
    await userEvent.clear(screen.getByLabelText(/^Hours/));
    await userEvent.type(screen.getByLabelText(/^Hours/), '08:30');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledWith(expect.objectContaining({ input: expect.objectContaining({ action_type_id: 2, unit_in: 'hours', days: null, hours: '08:30' }) }));
  });

  it('shows the server’s message under the field and stays open', async () => {
    state.save.mockRejectedValue(new ApiError('Could not save', 422, { description: 'Too vague' }));
    render(<DisciplinaryFormDialog target={{ mode: 'create' }} onClose={onClose} />);
    await fill('Warning');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Too vague')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('a duplicate starts from the action with "(copy)" added to the description', () => {
    const row = { id: 5, employees: [{ id: 3, name: 'Priya Raman', badge_id: 'EMP0003' }], action_type_id: 1, action_name: 'Warning', action_type: 'warning', block_login: false, description: 'Late', start_date: today, unit_in: null, days: null, hours: null, attachment_url: null, attachment_name: null };
    render(<DisciplinaryFormDialog target={{ mode: 'duplicate', row: row as never }} onClose={onClose} />);
    expect(screen.getByDisplayValue('Late (copy)')).toBeInTheDocument();
  });
});
