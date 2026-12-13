import { z } from 'zod';

/** A single required Name field (Horilla "Create Work Type" / "Create Employee Type"). */
export const namedSchema = (label: string) => z.object({ name: z.string().trim().min(1, `${label} is required`) });
export type NamedValues = z.infer<ReturnType<typeof namedSchema>>;
