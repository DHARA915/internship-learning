import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/services/http/apiError';
import { FaqCategoryFormDialog } from '@/modules/employee/submodules/policies-discipline/components/faq/FaqCategoryFormDialog';
import { FaqFormDialog } from '@/modules/employee/submodules/policies-discipline/components/faq/FaqFormDialog';

const state = vi.hoisted(() => ({ saveCategory: vi.fn(), saveFaq: vi.fn() }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: () => false }) }));
vi.mock('@/hooks/queries/employee/useFaq', () => ({
  useFaqTags: () => ({ data: [{ id: 1, name: 'Leave', color: '#111111' }, { id: 2, name: 'Pay', color: '#222222' }] }),
  useFaqMutations: () => ({ saveCategory: { mutateAsync: state.saveCategory, isPending: false }, saveFaq: { mutateAsync: state.saveFaq, isPending: false }, saveTag: { mutateAsync: vi.fn(), isPending: false } }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const onClose = vi.fn();
beforeEach(() => { vi.clearAllMocks(); state.saveCategory.mockResolvedValue({}); state.saveFaq.mockResolvedValue({}); });

describe('FAQ category form', () => {
  it('needs a title, then saves it trimmed and closes', async () => {
    render(<FaqCategoryFormDialog target="new" onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Title is required')).toBeInTheDocument();
    expect(state.saveCategory).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText(/Title/), '  Leave rules ');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.saveCategory).toHaveBeenCalledWith({ id: undefined, input: { title: 'Leave rules', description: null } });
    expect(onClose).toHaveBeenCalled();
  });

  it('"Save And Add Another" saves, empties the form and stays open', async () => {
    render(<FaqCategoryFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'First');
    await userEvent.click(screen.getByRole('button', { name: 'Save And Add Another' }));
    expect(state.saveCategory).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Title/)).toHaveValue('');
  });

  it('shows the server’s message under the field and stays open', async () => {
    state.saveCategory.mockRejectedValue(new ApiError('Could not save', 422, { title: 'This category exists' }));
    render(<FaqCategoryFormDialog target="new" onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Title/), 'Same');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('This category exists')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('FAQ form', () => {
  it('needs a question and an answer', async () => {
    render(<FaqFormDialog target="new" categoryId={4} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Question is required')).toBeInTheDocument();
    expect(screen.getByText('Answer is required')).toBeInTheDocument();
    expect(state.saveFaq).not.toHaveBeenCalled();
  });

  it('saves the FAQ in its category with the chosen tags', async () => {
    render(<FaqFormDialog target="new" categoryId={4} onClose={onClose} />);
    await userEvent.type(screen.getByLabelText(/Question/), 'How many leave days?');
    await userEvent.type(screen.getByLabelText(/Answer/), '20 a year.');
    await userEvent.click(screen.getByRole('combobox', { name: /Tags/ }));
    await userEvent.click(await screen.findByRole('option', { name: 'Leave' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(state.saveFaq).toHaveBeenCalledWith({ id: undefined, input: { category_id: 4, question: 'How many leave days?', answer: '20 a year.', tag_ids: [1] } });
    expect(onClose).toHaveBeenCalled();
  });
});
