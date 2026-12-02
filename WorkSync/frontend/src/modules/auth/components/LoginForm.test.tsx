import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LoginForm } from './LoginForm';
import { authService } from '../services/auth.service';
import { ApiError } from '@/services/http/apiError';

vi.mock('../services/auth.service', () => ({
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

  it('shows required-field errors without calling the API', async () => {
    const { user } = setup();
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText('Username is required')).toBeInTheDocument();
    expect(screen.getByText('Password is required')).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it('signs in with admin / admin', async () => {
    login.mockResolvedValue({ id: 1, username: 'admin', email: null, fullName: 'Admin', role: 'admin' });
    const { user, onSuccess } = setup();
    await user.type(screen.getByLabelText('Username'), 'admin');
    await user.type(screen.getByLabelText('Password'), 'admin');
    await user.click(screen.getByRole('button', { name: /sign in/i }));
    await vi.waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(login.mock.calls[0]?.[0]).toEqual({ username: 'admin', password: 'admin' });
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

  it('toggles password visibility', async () => {
    const { user } = setup();
    const field = screen.getByLabelText('Password');
    expect(field).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(field).toHaveAttribute('type', 'text');
  });
});
