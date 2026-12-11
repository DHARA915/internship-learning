import { z } from 'zod';

/** Rejecting asks why: the person who asked reads the reason. */
export const rejectReasonSchema = z.object({ reason: z.string().trim().min(1, 'Reason is required') });
export type RejectReasonValues = z.infer<typeof rejectReasonSchema>;
