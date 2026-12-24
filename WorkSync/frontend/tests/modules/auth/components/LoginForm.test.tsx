import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LoginForm } from '@/modules/auth/components/LoginForm';
import { authService } from '@/modules/auth/services/auth.service';
import { ApiError } from '@/services/http/apiError';

vi.mock('@/modules/auth/services/auth.service', () => ({
  authService: { login: vi.fn(), logout: vi.fn(), me: vi.fn() },
}));
const login = vi.mocked(authService.login);

function setup() {
  const onSuccess = vi.fn();
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <LoginForm onSuccess={onSuccess} />
    </QueryClientProvider>,
  );
  return { onSuccess, user: userEvent.setup() };
}

describe('LoginForm', () => {
  beforeEach(() => {
    login.mockReset();
  });

  it('starts empty: no login is filled in or shown on the page', () => {
    setup();
    expect(screen.getByLabelText('Username')).toHaveValue('');
    expect(screen.getByLabelText('Password')).toHaveValue('');
    expect(screen.queryByText(/demo credentials/i)).not.toBeInTheDocument();
    expect(screen.getAllByRole('button').map((button) => button.textContent)).not.toContain('Super Admin');
  });

  it('shows required-field errors without calling the API', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Username is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it('signs in with the typed username and password', async () => {
    login.mockResolvedValue({
      user: { id: 1, username: 'admin', email: null, fullName: 'Admin', employeeId: null, mustChangePassword: false },
      access: { roles: [{ key: 'super_admin', name: 'Super Admin' }], all: true, permissions: {}, fields: { personal: 'edit', sensitive: 'edit' } },
    });
    const { user, onSuccess } = setup();
    await user.type(screen.getByLabelText('Username'), 'admin');
    await user.type(screen.getByLabelText('Password'), 'a long and quiet river');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    await vi.waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(login.mock.calls[0]?.[0]).toEqual({ username: 'admin', password: 'a long and quiet river' });
  });

  it('shows the API message for wrong credentials', async () => {
    login.mockRejectedValue(new ApiError('Invalid username or password', 401));
    const { user, onSuccess } = setup();
    await user.type(screen.getByLabelText('Username'), 'admin');
    await user.type(screen.getByLabelText('Password'), 'wrong');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Invalid username or password')).toBeInTheDocument();
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
