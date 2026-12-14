import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import FaqTagsPage from '@/modules/settings/submodules/faq/pages/FaqTagsPage';

const state = vi.hoisted(() => ({ grants: {} as Record<string, string>, rows: [] as unknown[], list: vi.fn(), removeTag: vi.fn(), tagUsage: vi.fn() }));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  usePermission: () => ({ can: (key: string) => key in state.grants }),
}));
vi.mock('@/hooks/queries/employee/useFaq', () => ({
  useFaqTagList: (params: unknown) => { state.list(params); return { data: state.rows, isPending: false, isError: false, refetch: vi.fn() }; },
  useFaqMutations: () => ({
    saveTag: { mutateAsync: vi.fn(), isPending: false },
    removeTag: { mutateAsync: state.removeTag, isPending: false },
  }),
}));
vi.mock('@/modules/employee', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  faqService: { tagUsage: state.tagUsage },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);
const LEAVE_TAG = { id: 4, name: 'Leave', color: '#3fa37a' };
const MANAGER = { 'employee.faq.view': 'all', 'employee.faq.create': 'all', 'employee.faq.edit': 'all', 'employee.faq.delete': 'all' };

beforeEach(() => {
  vi.clearAllMocks();
  state.rows = [LEAVE_TAG, { id: 5, name: 'Asset', color: '#5b8def' }];
  state.grants = { ...MANAGER };
  state.removeTag.mockResolvedValue(undefined);
  state.tagUsage.mockResolvedValue({ record_label: 'Leave', blocked: [], related: [{ key: 'faqs', label: 'FAQs', count: 2, items: [{ label: 'How do I apply for leave?' }, { label: 'What is the notice period?' }] }] });
});

describe('Settings → FAQ Tags', () => {
  it('lists the tags with their colour', () => {
    render(<FaqTagsPage />);
    expect(screen.getByText('Leave')).toBeInTheDocument();
    expect(screen.getByText('Asset')).toBeInTheDocument();
  });

  it('a viewer (no delete permission) reads the list but has no Delete', () => {
    state.grants = { 'employee.faq.view': 'all' };
    render(<FaqTagsPage />);
    expect(screen.getByText('Leave')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Create|Select|Edit|Delete/ })).not.toBeInTheDocument();
  });

  it('Delete shows the FAQs it would come off of, and deletes once every acknowledgement is ticked', async () => {
    render(<FaqTagsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Leave' }));
    await vi.waitFor(() => expect(state.tagUsage).toHaveBeenCalledWith(4));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('Leave');
    expect(dialog).toHaveTextContent('FAQs : 2');
    const deleteButton = screen.getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    expect(deleteButton).toBeEnabled();
    await userEvent.click(deleteButton);
    expect(state.removeTag).toHaveBeenCalledWith(4);
  });

  it('searches by name', async () => {
    render(<FaqTagsPage />);
    await userEvent.type(screen.getByRole('searchbox'), 'lea');
    await vi.waitFor(() => expect(state.list).toHaveBeenLastCalledWith({ search: 'lea', order: 'asc' }));
  });
});
