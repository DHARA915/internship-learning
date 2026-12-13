import { z } from 'zod';

/** The "Create New …" dialog: one name, plus a parent select when the type needs one (Position → Department). */
export const lookupSchema = (hasParent: boolean) => z.object({
  name: z.string().trim().min(1, 'This field is required').max(100, 'Must be 100 characters or fewer'),
  parent_id: hasParent ? z.string().trim().min(1, 'This field is required') : z.string(),
});
export type LookupValues = z.infer<ReturnType<typeof lookupSchema>>;
