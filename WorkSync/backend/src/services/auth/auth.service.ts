import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { userRepository } from '../../repositories/auth/auth.user.repository.js';
import type { AuthUser, TokenPayload } from '../../types/auth/auth.types.js';
import type { UserRecord } from '../../types/auth/auth.user.types.js';
import type { LoginInput } from '../../validators/auth/auth.validator.js';

// Compared against when the username doesn't exist, so response time doesn't reveal valid usernames.
const DUMMY_HASH = '$2b$12$WyYXlACVMiS3RJid2siQGO2bG0U9.f8KXmZEk.XPIDoPIEN/yKtKS';
const INVALID = 'Invalid username or password';

export const toAuthUser = (u: UserRecord): AuthUser => ({
  id: u.id,
  username: u.username,
  email: u.email,
  fullName: u.full_name,
  role: u.role,
});

export const authService = {
  /** Checks credentials; returns the user or throws 401 with a generic message. */
  async login({ username, password }: LoginInput): Promise<AuthUser> {
    const user = await userRepository.findByUsername(username);
    const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
    if (!user || !ok) throw AppError.unauthorized(INVALID);
    if (!user.is_active) throw AppError.unauthorized('This account is disabled');
    await userRepository.touchLastLogin(user.id);
    return toAuthUser(user);
  },

  signToken(userId: number): string {
    const payload: TokenPayload = { sub: String(userId) };
    return jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.SESSION_TTL_HOURS * 3600 });
  },

  /** Returns the active user for a token, or null if the token is invalid/expired. */
  async userFromToken(token: string): Promise<AuthUser | null> {
    try {
      const { sub } = jwt.verify(token, env.JWT_SECRET) as TokenPayload;
      const user = await userRepository.findById(Number(sub));
      return user?.is_active ? toAuthUser(user) : null;
    } catch {
      return null;
    }
  },
};
