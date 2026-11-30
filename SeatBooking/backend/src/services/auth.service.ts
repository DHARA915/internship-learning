import { toPublicUser, type PublicUser, type UserRow } from '../models/user.model.js';
import userRepository from '../repositories/user.repository.js';
import type { LoginInput, RegisterInput } from '../validators/auth.validator.js';
import AppError from '../utils/AppError.js';
import { signAccessToken } from '../utils/jwt.js';
import { comparePassword, hashPassword } from '../utils/password.js';

export interface AuthResult { user: PublicUser; accessToken: string }

const issue = (user: UserRow): AuthResult => ({
  user: toPublicUser(user),
  accessToken: signAccessToken({ sub: user.id, role: user.role }),
});

export const authService = {
  async register(input: RegisterInput): Promise<AuthResult> {
    if (await userRepository.findByEmail(input.email)) throw AppError.conflict('An account with this email already exists');
    // Public sign-up always creates a normal user. Admins come from the seed / another admin, never from this endpoint.
    const user = await userRepository.create({ name: input.name, email: input.email, passwordHash: await hashPassword(input.password), role: 'user' });
    return issue(user);
  },

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await userRepository.findByEmail(input.email);
    const ok = await comparePassword(input.password, user?.password_hash);
    // Same message for "no such email" and "wrong password"
    if (!user || !ok) throw AppError.unauthorized('Invalid email or password');
    if (!user.is_active) throw AppError.forbidden('This account has been disabled');
    return issue(user);
  },

  async me(userId: string): Promise<PublicUser> {
    const user = await userRepository.findById(userId);
    if (!user || !user.is_active) throw AppError.unauthorized('Account not found or disabled');
    return toPublicUser(user);
  },
};

export default authService;
