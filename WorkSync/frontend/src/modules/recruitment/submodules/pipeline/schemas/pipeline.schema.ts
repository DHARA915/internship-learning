import { z } from 'zod';

/** Moving a candidate into a "Cancelled" stage needs a reason, the same as rejecting them anywhere else in Recruitment. */
export const rejectCandidateSchema = z.object({
  rejection_reason_id: z.string().min(1, 'Choose why this candidate is being rejected'),
});
export interface RejectCandidateValues { rejection_reason_id: string }
