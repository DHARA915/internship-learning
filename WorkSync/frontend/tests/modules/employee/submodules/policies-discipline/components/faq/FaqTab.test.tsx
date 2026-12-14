import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FaqTab } from '@/modules/employee/submodules/policies-discipline/components/faq/FaqTab';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

const state = vi.hoisted(() => ({
  grants: {} as Record<string, string>, categories: [] as unknown[], removeCategory: vi.fn(),
  usage: { record_label: 'Leave', blocked: [], related: [{ key: 'faqs', label: 'FAQs', count: 2, items: [{ label: 'How do I apply for leave?' }, { label: 'What is the notice period?' }] }] } as unknown,
}));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => key in state.grants }) }));
vi.mock('@/hooks/queries/employee/useFaq', () => ({
  useFaqCategories: () => ({ data: state.categories, isLoading: false, error: null, refetch: vi.fn() }),
  useFaqCategoryUsage: () => ({ data: state.usage, isPending: false }),
  useFaqs: () => ({ data: [], isLoading: false }),
  useFaqTemplates: () => ({ data: [], isLoading: false, error: null }),
  useFaqTags: () => ({ data: [] }),
  useFaqMutations: () => ({
    saveCategory: { mutateAsync: vi.fn(), isPending: false }, removeCategory: { mutate: state.removeCategory, isPending: false },
    saveFaq: { mutateAsync: vi.fn(), isPending: false }, removeFaq: { mutate: vi.fn(), isPending: false },
    loadTemplates: { mutateAsync: vi.fn(), isPending: false },
  }),
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}><MemoryRouter>{reactElement}</MemoryRouter></QueryClientProvider>);

const TAB = { value: 'faq' as const, label: 'FAQ', title: 'FAQ Categories', permission: P.faq.view };
const CATEGORY = { id: 3, title: 'Leave', description: 'Leave related questions', faq_count: 2 };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { [P.faq.view]: 'all', [P.faq.create]: 'all', [P.faq.edit]: 'all', [P.faq.delete]: 'all' };
  state.categories = [CATEGORY];
});

describe('FAQ categories: delete-confirmation', () => {
  it('shows the FAQs a category would take with it, and deletes once every acknowledgement is ticked', async () => {
    render(<FaqTab tab={TAB} />);
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Leave' }));
    await userEvent.click(screen.getByText('Delete'));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('Leave');
    expect(dialog).toHaveTextContent('FAQs : 2');
    const deleteButton = screen.getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    expect(state.removeCategory).not.toHaveBeenCalled();
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    await userEvent.click(deleteButton);
    expect(state.removeCategory).toHaveBeenCalledWith(3, expect.anything());
  });

  it('a viewer with only the view key has no Delete action', () => {
    state.grants = { [P.faq.view]: 'all' };
    render(<FaqTab tab={TAB} />);
    expect(screen.queryByRole('button', { name: 'Actions for Leave' })).not.toBeInTheDocument();
  });
});
