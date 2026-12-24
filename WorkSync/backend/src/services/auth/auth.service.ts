import { createHash, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { BCRYPT_COST, LOCKOUT_MINUTES, MAX_FAILED_LOGINS } from '../../constants/auth.js';
import { AppError } from '../../utils/AppError.js';
import { passwordProblem } from '../../utils/password.js';
import { userRepository } from '../../repositories/auth/auth.user.repository.js';
import { accessService } from '../access/access.service.js';
import { auditService } from '../audit/audit.log.service.js';
import { attendanceClockService } from '../attendance/attendance.clock.service.js';
import type { AuthAccess, AuthUser, TokenPayload } from '../../types/auth/auth.types.js';
import type { UserRecord } from '../../types/auth/auth.user.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { ChangePasswordInput, LoginInput } from '../../validators/auth/auth.validator.js';

// Compared against when the user doesn't exist, so response time doesn't reveal valid usernames.
const DUMMY_HASH = '$2b$12$WyYXlACVMiS3RJid2siQGO2bG0U9.f8KXmZEk.XPIDoPIEN/yKtKS';
const INVALID = 'Invalid username or password';

/** Strips the stored user record down to the public shape sent to the client (no password hash, no internal columns). */
export const toAuthUser = (userRecord: UserRecord): AuthUser => ({
  id: userRecord.id,
  username: userRecord.username,
  email: userRecord.email,
  fullName: userRecord.full_name,
  employeeId: userRecord.employee_id,
  mustChangePassword: userRecord.must_change_password,
});

/** Shapes resolved access (roles, permission grants, scoped fields) for the client. */
export const toAuthAccess = (resolvedAccess: ResolvedAccess): AuthAccess => ({
  roles: resolvedAccess.roles.map((role) => ({ key: role.key, name: role.name })),
  all: resolvedAccess.all,
  permissions: resolvedAccess.grants,
  fields: resolvedAccess.fields,
});

/** Hashes a plaintext password with the configured bcrypt cost. */
export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_COST);

/** A token's fingerprint: what the list of signed-out tokens holds, so reading that list gives nobody a session. */
const fingerprint = (token: string) => createHash('sha256').update(token).digest('hex');

type Meta = { ip?: string | null };

/** Login, session tokens and password changes. */
export const authService = {
  /** Checks credentials with lockout; returns the user and a token for a fresh session. Errors stay generic. */
  async login({ username, password }: LoginInput, meta: Meta = {}): Promise<{ user: AuthUser; token: string }> {
    const user = await userRepository.findByLogin(username);
    if (user?.locked_until && new Date(user.locked_until) > new Date()) {
      throw AppError.unauthorized('Too many failed attempts. Try again in a few minutes or ask HR to unlock your account.');
    }
    const passwordMatches = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
    if (!user || !passwordMatches) {
      if (user) {
        const locked = await userRepository.recordFailedLogin(user.id, MAX_FAILED_LOGINS, LOCKOUT_MINUTES);
        await auditService.record({ actorId: null, action: locked ? 'auth.locked' : 'auth.login_failed', targetType: 'user', targetId: user.id, ip: meta.ip });
      }
      throw AppError.unauthorized(INVALID);
    }
    if (!user.is_active) throw AppError.unauthorized('This account is disabled. Please contact HR.');
    if (user.login_blocked) {
      throw AppError.unauthorized('Your login is blocked by a disciplinary action. Please contact HR.');
    }
    if (user.must_change_password && user.temp_password_expires_at && new Date(user.temp_password_expires_at) < new Date()) {
      throw AppError.unauthorized('Your temporary password has expired. Ask HR for a new one.');
    }
    await userRepository.recordLogin(user.id);
    await auditService.record({ actorId: user.id, action: 'auth.login', targetType: 'user', targetId: user.id, ip: meta.ip });
    return { user: toAuthUser(user), token: this.signToken(user.id, user.session_version) };
  },

  /** Signs a session JWT; `sessionVersion` is checked back on every request so "sign out everywhere" can invalidate it. */
  signToken(userId: number, sessionVersion: number): string {
    const payload: TokenPayload = { sub: String(userId), sv: sessionVersion };
    // `jwtid` makes every token different: two devices that signed in within the same second must not share one, or signing out of one would end both.
    return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.SESSION_TTL_HOURS * 3600, algorithm: 'HS256', jwtid: randomUUID() });
  },

  /** The user id in a token this server signed and that has not expired, or null. No database: only for telling callers apart (rate limits), never for access. */
  userIdOfToken(token: string | undefined): number | null {
    if (!token) return null;
    try { return Number((jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as TokenPayload).sub); } catch { return null; }
  },

  /** Ends this one session: a copy of its token stops working at once. The user's other devices stay signed in. */
  async endSession(token: string | undefined): Promise<void> {
    if (!token) return;
    let expiresAt: number | undefined;
    try { expiresAt = (jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as { exp?: number }).exp; } catch { return; /* not ours or already expired: nothing to end */ }
    await userRepository.revokeToken(fingerprint(token), new Date((expiresAt ?? 0) * 1000));
  },

  /** Signing out is refused while the Attendance clock is running (check out first). A missing or expired session can always sign out. */
  async assertCanLogout(token: string | undefined) {
    const user = token ? await this.userFromToken(token) : null;
    await attendanceClockService.assertCanLogout(user?.employeeId ?? null);
  },

  /** Verifies the JWT and loads the user, returning null if it is invalid, expired, signed out, revoked, inactive or login-blocked. */
  async userFromToken(token: string): Promise<AuthUser | null> {
    try {
      const { sub, sv: sessionVersion } = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as TokenPayload;
      const [user, signedOut] = await Promise.all([userRepository.findById(Number(sub)), userRepository.isTokenRevoked(fingerprint(token))]);
      if (signedOut || !user?.is_active || user.session_version !== sessionVersion) return null;
      // A login-blocking disciplinary action (suspension, dismissal) also ends sessions already open.
      if (user.login_blocked) return null;
      return toAuthUser(user);
    } catch {
      return null;
    }
  },

  /** Resolves and shapes a user's current access (roles, permissions, scoped fields). */
  async access(user: AuthUser): Promise<AuthAccess> {
    return toAuthAccess(await accessService.resolve(user));
  },

  /** Self-service change: needs the current password; other sessions end; returns a token for this one. */
  async changePassword(userId: number, input: ChangePasswordInput, meta: Meta = {}): Promise<string> {
    const user = await userRepository.findById(userId);
    if (!user) throw AppError.unauthorized();
    if (!(await bcrypt.compare(input.current_password, user.password_hash))) {
      throw AppError.unprocessable('Please correct the highlighted fields', { current_password: 'Current password is incorrect' });
    }
    if (input.new_password === input.current_password) {
      throw AppError.unprocessable('Please correct the highlighted fields', { new_password: 'Choose a password different from the current one' });
    }
    const problem = passwordProblem(input.new_password, [user.username, user.full_name, user.email]);
    if (problem) throw AppError.unprocessable('Please correct the highlighted fields', { new_password: problem });
    const sessionVersion = await userRepository.setPassword(user.id, await hashPassword(input.new_password), { mustChange: false, tempExpiresAt: null });
    await auditService.record({ actorId: user.id, action: 'auth.password_changed', targetType: 'user', targetId: user.id, ip: meta.ip });
    return this.signToken(user.id, sessionVersion);
  },

  /** "Sign out everywhere": every session ends; returns a token so this device stays signed in. */
  async revokeOtherSessions(userId: number, meta: Meta = {}): Promise<string> {
    const sessionVersion = await userRepository.bumpSessionVersion(userId);
    await auditService.record({ actorId: userId, action: 'auth.sessions_revoked', targetType: 'user', targetId: userId, ip: meta.ip });
    return this.signToken(userId, sessionVersion);
  },
};
