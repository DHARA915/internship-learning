import { z } from 'zod';

/** Same rules as the server (NIST SP 800-63B-4): length matters, no forced symbols; the server also checks common passwords. */
export const PASSWORD_MIN = 15;
export const PASSWORD_MAX = 64;

export const changePasswordSchema = z.object({
  current_password: z.string().min(1, 'Current password is required'),
  new_password: z.string()
    .refine((value) => [...value].length >= PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`)
    .refine((value) => [...value].length <= PASSWORD_MAX, `Use at most ${PASSWORD_MAX} characters`),
  confirm_password: z.string().min(1, 'Please confirm the new password'),
}).refine((value) => value.new_password === value.confirm_password, { path: ['confirm_password'], message: 'Passwords do not match' })
  .refine((value) => value.new_password !== value.current_password, { path: ['new_password'], message: 'Choose a password different from the current one' });

export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;
