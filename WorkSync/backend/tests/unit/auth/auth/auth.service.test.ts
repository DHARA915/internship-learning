import { beforeEach, describe, expect, it, vi } from 'vitest';
import { userRepository } from '../../../../src/repositories/auth/auth.user.repository.js';
import { authService } from '../../../../src/services/auth/auth.service.js';
import { adminUser } from '../../../fixtures/users.js';

vi.mock('../../../../src/repositories/auth/auth.user.repository.js', async () => (await import('../../../helpers/mocks.js')).userRepositoryMock());
vi.mock('../../../../src/repositories/audit/audit.log.repository.js', async () => (await import('../../../helpers/mocks.js')).auditRepositoryMock());
const repo = vi.mocked(userRepository);

describe('authService.login', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns the user (without password hash) for correct credentials', async () => {
    repo.findByLogin.mockResolvedValue(adminUser());
    const { user, token } = await authService.login({ username: 'admin', password: 'admin' });
    expect(user).toEqual({ id: 1, username: 'admin', email: 'admin@worksync.local', fullName: 'Admin', employeeId: null, mustChangePassword: false });
    expect(user).not.toHaveProperty('password_hash');
    expect(token).toEqual(expect.any(String));
    expect(repo.recordLogin).toHaveBeenCalledWith(1);
  });

  it('rejects a wrong password with a generic 401', async () => {
    repo.findByLogin.mockResolvedValue(adminUser());
    await expect(authService.login({ username: 'admin', password: 'wrong' })).rejects.toMatchObject({
      statusCode: 401, message: 'Invalid username or password',
    });
  });

  it('rejects an unknown username with the same message', async () => {
    repo.findByLogin.mockResolvedValue(undefined);
    await expect(authService.login({ username: 'ghost', password: 'x' })).rejects.toMatchObject({
      statusCode: 401, message: 'Invalid username or password',
    });
  });

  it('counts a failed attempt for an existing user', async () => {
    repo.findByLogin.mockResolvedValue(adminUser());
    await expect(authService.login({ username: 'admin', password: 'wrong' })).rejects.toMatchObject({ statusCode: 401 });
    expect(repo.recordFailedLogin).toHaveBeenCalledWith(1, 5, 15);
  });

  it('refuses a locked account without checking the password', async () => {
    repo.findByLogin.mockResolvedValue(adminUser({ locked_until: new Date(Date.now() + 60_000) }));
    await expect(authService.login({ username: 'admin', password: 'admin' })).rejects.toMatchObject({ statusCode: 401, message: expect.stringMatching(/Too many failed attempts/) });
    expect(repo.recordLogin).not.toHaveBeenCalled();
  });

  it('refuses an expired temporary password', async () => {
    repo.findByLogin.mockResolvedValue(adminUser({ must_change_password: true, temp_password_expires_at: new Date(Date.now() - 1000) }));
    await expect(authService.login({ username: 'admin', password: 'admin' })).rejects.toMatchObject({ message: expect.stringMatching(/expired/) });
  });

  it('rejects a disabled account', async () => {
    repo.findByLogin.mockResolvedValue(adminUser({ is_active: false }));
    await expect(authService.login({ username: 'admin', password: 'admin' })).rejects.toMatchObject({ statusCode: 401 });
  });
});

describe('session tokens', () => {
  it('round-trips a signed token to the active user', async () => {
    repo.findById.mockResolvedValue(adminUser());
    const user = await authService.userFromToken(authService.signToken(1, 1));
    expect(user?.username).toBe('admin');
  });

  it('returns null once the session version changed (signed out everywhere)', async () => {
    repo.findById.mockResolvedValue(adminUser({ session_version: 2 }));
    expect(await authService.userFromToken(authService.signToken(1, 1))).toBeNull();
  });

  it('ends one session only: its token is remembered by a fingerprint, never as it is, and another device keeps its own', async () => {
    repo.findById.mockResolvedValue(adminUser());
    const laptop = authService.signToken(1, 1);
    const phone = authService.signToken(1, 1); // the same second: still a token of its own
    expect(phone).not.toBe(laptop);
    await authService.endSession(laptop);
    const [hash, expiresAt] = repo.revokeToken.mock.calls[0]!;
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(laptop).not.toContain(hash);
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now() + 23 * 3600_000);
    repo.isTokenRevoked.mockImplementation(async (tokenHash) => tokenHash === hash);
    expect(await authService.userFromToken(laptop)).toBeNull();
    expect((await authService.userFromToken(phone))?.username).toBe('admin');
    repo.isTokenRevoked.mockImplementation(async () => false);
  });

  it('has nothing to end without a token this server signed, so nobody can fill the list', async () => {
    repo.revokeToken.mockClear();
    for (const token of [undefined, '', 'nonsense', authService.signToken(1, 1) + 'x']) await authService.endSession(token);
    expect(repo.revokeToken).not.toHaveBeenCalled();
    expect(authService.userIdOfToken(authService.signToken(7, 1))).toBe(7);
    expect(authService.userIdOfToken('nonsense')).toBeNull();
  });

  it('returns null for a tampered token', async () => {
    expect(await authService.userFromToken(authService.signToken(1, 1) + 'x')).toBeNull();
  });
});
