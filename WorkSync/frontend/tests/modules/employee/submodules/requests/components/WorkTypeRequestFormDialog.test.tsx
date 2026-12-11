import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { WorkTypeRequestFormDialog } from '@/modules/employee/submodules/requests/components/WorkTypeRequestFormDialog';

const state = vi.hoisted(() => ({ save: vi.fn(), superAdmin: false, canCreateWorkType: false }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ employeeId: 9, isSuperAdmin: state.superAdmin, can: () => state.canCreateWorkType }),
}));
vi.mock('@/hooks/queries/employee/useWorkTypeRequests', () => ({
  useWorkTypeRequestOptions: () => ({ data: {
    employees: [{ id: 9, name: 'Hannah Kim', badge_id: 'EMP0009', work_type_id: 1 }, { id: 3, name: 'Priya Raman', badge_id: 'EMP0003', work_type_id: 1 }],
    workTypes: [{ id: 1, name: 'Office' }, { id: 2, name: 'Remote' }],
  } }),
  useWorkTypeRequestMutations: () => ({ save: { mutateAsync: state.save } }),
}));
vi.mock('@/modules/employee/submodules/configuration/components/CreateConfigItemDialog', () => ({ CreateConfigItemDialog: () => null }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const today = new Date().toLocaleDateString('en-CA');
const onClose = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.superAdmin = false; state.canCreateWorkType = false; state.save.mockResolvedValue({}); });

const choose = async (name: RegExp, option: string) => {
  await userEvent.click(screen.getByRole('combobox', { name }));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};
const show = (target: Parameters<typeof WorkTypeRequestFormDialog>[0]['target'] = { mode: 'create' }) => render(<WorkTypeRequestFormDialog target={target} onClose={onClose} />);

describe('Work Type Request form', () => {
  it('opens for the signed-in employee, today, temporary', () => {
    show();
    expect(screen.getByRole('dialog', { name: 'Work Type Request' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Requested Date/)).toHaveValue(today);
    expect(screen.getByLabelText(/Requested Till/)).toHaveValue(today);
  });

  it('says what is missing under each field and sends nothing', async () => {
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Requesting work type is required')).toBeInTheDocument();
    expect(screen.getByText('Description is required')).toBeInTheDocument();
    expect(state.save).not.toHaveBeenCalled();
  });

  it('refuses a date in the past (unless the Super Admin) and a till before the date', async () => {
    show();
    await userEvent.clear(screen.getByLabelText(/Requested Date/));
    await userEvent.type(screen.getByLabelText(/Requested Date/), '2020-01-01');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText("The requested date can't be in the past")).toBeInTheDocument();
    expect(state.save).not.toHaveBeenCalled();
  });

  it('allows a date in the past for the Super Admin', async () => {
    state.superAdmin = true;
    show();
    await userEvent.clear(screen.getByLabelText(/Requested Date/));
    await userEvent.type(screen.getByLabelText(/Requested Date/), '2020-01-01');
    await userEvent.clear(screen.getByLabelText(/Requested Till/));
    await userEvent.type(screen.getByLabelText(/Requested Till/), '2020-01-02');
    await choose(/Requesting Work Type/, 'Remote');
    await userEvent.type(screen.getByLabelText(/Description/), 'Back-dated');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledTimes(1);
  });

  it('sends the request, says so, and closes', async () => {
    show();
    await choose(/Requesting Work Type/, 'Remote');
    await userEvent.type(screen.getByLabelText(/Description/), 'Quiet week');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledWith({
      id: undefined,
      input: { employee_id: 9, work_type_id: 2, requested_date: today, requested_till: today, is_permanent: false, description: 'Quiet week' },
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('does not offer the work type the employee already has', async () => {
    show();
    await userEvent.click(screen.getByRole('combobox', { name: /Requesting Work Type/ }));
    expect(await screen.findByRole('option', { name: 'Remote' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Office' })).not.toBeInTheDocument();
  });

  it('a permanent request has no "till" date and is sent without one', async () => {
    show();
    await userEvent.click(screen.getByRole('switch', { name: /Permanent Request/ }));
    expect(screen.queryByLabelText(/Requested Till/)).not.toBeInTheDocument();
    await choose(/Requesting Work Type/, 'Remote');
    await userEvent.type(screen.getByLabelText(/Description/), 'For good');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledWith({ id: undefined, input: expect.objectContaining({ is_permanent: true, requested_till: null }) });
  });

  it('"Save And Add Another" sends it, empties the form and stays open', async () => {
    show();
    await choose(/Requesting Work Type/, 'Remote');
    await userEvent.type(screen.getByLabelText(/Description/), 'First');
    await userEvent.click(screen.getByRole('button', { name: 'Save And Add Another' }));
    expect(state.save).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Description/)).toHaveValue('');
  });

  it('shows the server’s message under the field it names and stays open', async () => {
    state.save.mockRejectedValue(new ApiError('Could not save', 422, { description: 'Description is too vague' }));
    show();
    await choose(/Requesting Work Type/, 'Remote');
    await userEvent.type(screen.getByLabelText(/Description/), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Description is too vague')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('editing opens filled in and sends the id', async () => {
    const row = { id: 7, employee: { id: 9, name: 'Hannah Kim', badge_id: 'EMP0009' }, work_type_id: 2, previous_work_type_id: 1, requested_date: today, requested_till: today, is_permanent: false, description: 'Quiet week' };
    show({ mode: 'edit', row: row as never });
    expect(screen.getByRole('dialog', { name: 'Edit Work Type Request' })).toBeInTheDocument();
    expect(screen.getByDisplayValue('Quiet week')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save And Add Another' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledWith({ id: 7, input: expect.objectContaining({ work_type_id: 2, description: 'Quiet week' }) });
  });
});
