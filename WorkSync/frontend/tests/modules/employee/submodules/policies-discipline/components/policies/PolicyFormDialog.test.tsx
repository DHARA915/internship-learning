import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { PolicyFormDialog } from '@/modules/employee/submodules/policies-discipline/components/policies/PolicyFormDialog';

const state = vi.hoisted(() => ({ save: vi.fn(), canPublish: true, policy: undefined as unknown }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: () => state.canPublish }),
}));
vi.mock('@/hooks/queries/employee/usePolicies', () => ({
  usePolicy: () => ({ data: state.policy, isLoading: false }),
  usePolicyMutations: () => ({ save: { mutateAsync: state.save, isPending: false } }),
  useAudiencePreview: () => ({ data: undefined, isFetching: false, isError: false }),
}));
vi.mock('@/hooks/queries/employee/useEmployees', () => ({ useEmployeeLookups: () => ({ data: { departments: [{ id: 1, name: 'Sales' }, { id: 2, name: 'Engineering' }], jobPositions: [], jobRoles: [], shifts: [], employeeTypes: [], workTypes: [], companies: [] } }) }));
vi.mock('@/hooks/queries/employee/usePickerEmployees', () => ({ usePickerEmployees: () => [] }));
vi.mock('@/components/common/rich-text', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  RichTextEditor: ({ value, onChange, id }: { value: string; onChange: (html: string) => void; id: string }) => <textarea id={id} aria-label="Body" value={value} onChange={(event) => onChange(event.target.value)} />,
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.canPublish = true; state.policy = undefined; state.save.mockResolvedValue({}); });

describe('Policy form', () => {
  it('needs a title and a body', async () => {
    render(<PolicyFormDialog target="new" onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Title is required')).toBeInTheDocument();
    expect(screen.getByText('Body is required')).toBeInTheDocument();
    expect(state.save).not.toHaveBeenCalled();
  });

  it('saves a policy for everyone, published, and closes', async () => {
    render(<PolicyFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), ' Dress code ');
    await userEvent.type(screen.getByLabelText('Body'), '<p>Smart casual</p>');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledWith({
      id: undefined, files: [], removedFileIds: [],
      input: { title: 'Dress code', body: '<p>Smart casual</p>', is_visible_to_all: true, employee_ids: [], department_ids: [], job_position_ids: [], is_published: true },
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('not for everyone needs at least one employee, department or job position', async () => {
    render(<PolicyFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'Sales rules');
    await userEvent.type(screen.getByLabelText('Body'), 'Text');
    await userEvent.click(screen.getByRole('switch', { name: /Publish to all/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Choose at least one employee, department or job position')).toBeInTheDocument();
    expect(state.save).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('combobox', { name: /Department/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Sales' }));
    expect(screen.queryByText('Choose at least one employee, department or job position')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledWith(expect.objectContaining({ input: expect.objectContaining({ is_visible_to_all: false, department_ids: [1] }) }));
  });

  it('without the publish permission a new policy is a draft: no publish switch and no is_published sent', async () => {
    state.canPublish = false;
    render(<PolicyFormDialog target="new" onClose={onClose} />);
    expect(screen.queryByRole('switch', { name: /Publish now/ })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Title/), 'Draft');
    await userEvent.type(screen.getByLabelText('Body'), 'Text');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save.mock.calls[0]?.[0].input).not.toHaveProperty('is_published');
  });

  it('shows the server’s message under the field and stays open', async () => {
    state.save.mockRejectedValue(new ApiError('Could not save', 422, { title: 'A policy with this title exists' }));
    render(<PolicyFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'Same');
    await userEvent.type(screen.getByLabelText('Body'), 'Text');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('A policy with this title exists')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('editing opens filled in and sends the id', async () => {
    state.policy = { id: 3, title: 'Old', body: 'Old body', is_visible_to_all: true, is_published: true, attachments: [], audience: null };
    render(<PolicyFormDialog target={3} onClose={onClose} />);
    expect(screen.getByDisplayValue('Old')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.save).toHaveBeenCalledWith(expect.objectContaining({ id: 3, input: expect.objectContaining({ title: 'Old', body: 'Old body' }) }));
  });
});
