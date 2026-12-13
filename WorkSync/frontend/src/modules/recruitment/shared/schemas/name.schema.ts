import { z } from 'zod';

/** A recruitment list of unique names (Sources, Rejection Reasons, Skill Zone): name (+ optional description) and Active. */
export const nameSchema = (withDescription: boolean) => z.object({
  name: z.string().trim().min(1, 'Name is required').max(withDescription ? 100 : 150, `Name must be ${withDescription ? 100 : 150} characters or fewer`),
  description: z.string(),
  is_active: z.boolean(),
});
export type NameValues = z.infer<ReturnType<typeof nameSchema>>;
