import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { describe, expect, it, vi } from 'vitest';
import { rootReducer } from '@/store/rootReducer';
import UserListPage from '@/modules/settings/submodules/users/pages/UserListPage';

const login = (id: number, name: string, manage: boolean) => ({
  id, username: name.toLowerCase(), email: null, full_name: name, employee_id: id, badge_id: null, photo_url: null, job_position: null, is_active: true, must_change_password: false, locked: false,
  last_login_at: null, created_at: '2026-12-01T10:00:00Z', roles: [{ id: 5, key: 'hr_manager', name: 'HR Manager' }], is_reporting_manager: false, can: { manage },
});
const rows = [login(3, 'Olivia', false), login(9, 'Jacob', false), login(4, 'Ahmed', true)];
vi.mock('@/hooks/auth/usePermission', async (importOriginal) => ({ ...(await importOriginal<Record<string, unknown>>()), usePermission: () => ({ can: () => true }) }));
vi.mock('@/hooks/queries/auth/useCurrentUser', () => ({ useCurrentUser: () => ({ data: { user: { id: 3 } } }) }));
vi.mock('@/hooks/queries/settings/useAccounts', () => {
  const idle = { mutate: vi.fn(), isPending: false };
  return {
    useAccounts: () => ({ data: { data: rows, total: rows.length }, isPending: false, isError: false, refetch: vi.fn() }),
    useAccountMutations: () => ({ resetPassword: idle, revokeSessions: idle, setActive: idle, unlock: idle, create: idle, setRoles: idle }),
    useAssignableRoles: () => ({ data: [] }), useAccountCandidates: () => ({ data: [] }),
  };
});

describe('Users & logins: who may be managed', () => {
  it('offers the menu only for the logins the server lets the viewer manage, and says why not for the others', () => {
    render(<Provider store={configureStore({ reducer: rootReducer })}><QueryClientProvider client={new QueryClient()}><UserListPage /></QueryClientProvider></Provider>);
    expect(screen.getByRole('button', { name: 'Actions for Ahmed' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Actions for Olivia' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Actions for Jacob' })).not.toBeInTheDocument();
    expect(screen.getByTitle('Use Change password for your own login')).toBeInTheDocument();
    expect(screen.getByTitle('Only someone above them in HR can manage this login')).toBeInTheDocument();
  });
});
