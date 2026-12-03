import { z } from 'zod';
import { PASSWORD_MAX_LENGTH } from '../../constants/auth.js';

export const loginSchema = z.object({
  username: z.string({ error: 'Username is required' }).trim().min(1, 'Username is required').max(150),
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required').max(200),
});

/** Policy rules (length, block list, personal info) are checked in the service, where the user is known. */
export const changePasswordSchema = z.object({
  current_password: z.string({ error: 'Current password is required' }).min(1, 'Current password is required').max(200),
  new_password: z.string({ error: 'New password is required' }).min(1, 'New password is required').max(PASSWORD_MAX_LENGTH * 4),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
