import { beforeEach, describe, expect, it, vi } from 'vitest';
import { userRepository } from '../../src/repositories/auth/auth.user.repository.js';
import { authService } from '../../src/services/auth/auth.service.js';
import { adminUser } from '../fixtures/users.js';

vi.mock('../../src/repositories/auth/auth.user.repository.js', () => ({
  userRepository: { findByUsername: vi.fn(), findById: vi.fn(), touchLastLogin: vi.fn() },
}));
const repo = vi.mocked(userRepository);

describe('authService.login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns the user (without password hash) for correct credentials', async () => {
    repo.findByUsername.mockResolvedValue(adminUser());
    const user = await authService.login({ username: 'admin', password: 'admin' });
    expect(user).toEqual({ id: 1, username: 'admin', email: 'admin@worksync.local', fullName: 'Admin', role: 'admin' });
    expect(user).not.toHaveProperty('password_hash');
    expect(repo.touchLastLogin).toHaveBeenCalledWith(1);
  });

  it('rejects a wrong password with a generic 401', async () => {
    repo.findByUsername.mockResolvedValue(adminUser());
    await expect(authService.login({ username: 'admin', password: 'wrong' })).rejects.toMatchObject({
      statusCode: 401, message: 'Invalid username or password',
    });
  });

  it('rejects an unknown username with the same message', async () => {
    repo.findByUsername.mockResolvedValue(undefined);
    await expect(authService.login({ username: 'ghost', password: 'x' })).rejects.toMatchObject({
      statusCode: 401, message: 'Invalid username or password',
    });
  });

  it('rejects a disabled account', async () => {
    repo.findByUsername.mockResolvedValue(adminUser({ is_active: false }));
    await expect(authService.login({ username: 'admin', password: 'admin' })).rejects.toMatchObject({ statusCode: 401 });
  });
});

describe('session tokens', () => {
  it('round-trips a signed token to the active user', async () => {
    repo.findById.mockResolvedValue(adminUser());
    const user = await authService.userFromToken(authService.signToken(1));
    expect(user?.username).toBe('admin');
  });

  it('returns null for a tampered token', async () => {
    expect(await authService.userFromToken(authService.signToken(1) + 'x')).toBeNull();
  });
});
