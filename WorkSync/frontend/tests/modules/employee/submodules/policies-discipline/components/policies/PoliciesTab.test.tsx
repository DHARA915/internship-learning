import { render as rtlRender, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PoliciesTab } from '@/modules/employee/submodules/policies-discipline/components/policies/PoliciesTab';
import { PERMISSIONS as P } from '@/hooks/auth/usePermission';

const state = vi.hoisted(() => ({
  grants: {} as Record<string, string>, policies: [] as unknown[], remove: vi.fn(), live: vi.fn(),
  usage: { record_label: 'Leave Policy', blocked: [], related: [{ key: 'attachments', label: 'Attachments', count: 1, items: [{ label: 'handbook.pdf' }] }, { key: 'audience', label: 'Audience', count: 3 }] } as unknown,
}));
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: (key: string) => key in state.grants }) }));
vi.mock('@/hooks/queries/employee/usePolicies', () => ({
  usePolicies: () => ({ data: state.policies, isLoading: false, error: null, refetch: vi.fn() }),
  usePolicy: () => ({ data: undefined, isLoading: false }),
  usePolicyUsage: () => ({ data: state.usage, isPending: false }),
  usePolicyMutations: () => ({
    publish: { mutate: vi.fn(), isPending: false, variables: undefined }, remove: { mutate: state.remove, isPending: false },
    save: { mutateAsync: vi.fn(), isPending: false },
  }),
}));
vi.mock('@/hooks/common/useLiveRefresh', () => ({ useLiveRefresh: (...args: unknown[]) => state.live(...args) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const render = (reactElement: ReactElement) => rtlRender(<QueryClientProvider client={new QueryClient()}>{reactElement}</QueryClientProvider>);

const TAB = { value: 'policies' as const, label: 'Policies', title: 'Policies', permission: P.policy.view };
const POLICY = { id: 7, title: 'Leave Policy', body: '<p>Rules</p>', is_visible_to_all: true, is_published: true, published_at: '2026-01-01', updated_at: '2026-01-01' };

beforeEach(() => {
  vi.clearAllMocks();
  state.grants = { [P.policy.view]: 'all', [P.policy.create]: 'all', [P.policy.edit]: 'all', [P.policy.publish]: 'all', [P.policy.delete]: 'all' };
  state.policies = [POLICY];
});

describe('Policies: delete-confirmation', () => {
  it('shows the attachments and audience a policy would take with it, and deletes once every acknowledgement is ticked', async () => {
    render(<PoliciesTab tab={TAB} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete Leave Policy' }));
    const dialog = await screen.findByRole('dialog', { name: 'Delete Confirmation' });
    expect(dialog).toHaveTextContent('Leave Policy');
    expect(dialog).toHaveTextContent('Attachments : 1');
    expect(dialog).toHaveTextContent('Audience : 3');
    const deleteButton = screen.getByRole('button', { name: 'Delete' });
    expect(deleteButton).toBeDisabled();
    expect(state.remove).not.toHaveBeenCalled();
    for (const checkbox of screen.getAllByRole('checkbox')) await userEvent.click(checkbox);
    await userEvent.click(deleteButton);
    expect(state.remove).toHaveBeenCalledWith(7, expect.anything());
  });

  it('a viewer with only the view key has no Delete action', () => {
    state.grants = { [P.policy.view]: 'all' };
    render(<PoliciesTab tab={TAB} />);
    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument();
  });
});
