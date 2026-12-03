import { z } from 'zod';

export const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username is required').max(150, 'Username is too long'),
  password: z.string().min(1, 'Password is required').max(200, 'Password is too long'),
});

/** Form values — derived from the schema, never written by hand. */
export type LoginFormValues = z.infer<typeof loginSchema>;
