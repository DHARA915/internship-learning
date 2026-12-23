import { z } from 'zod';

const id = z.coerce.number().int().positive();

/** Moving a candidate to another stage on the Pipeline board; a reason is required only when the destination is a "Cancelled" stage (checked in the service, since it depends on the stage's type). */
export const moveCandidateSchema = z.object({
  stage_id: id,
  rejection_reason_id: id.optional(),
  /** The stage the person saw the candidate in; if they have moved since, the move is refused (409) instead of silently overwriting the other person's move. */
  from_stage_id: id.optional(),
});
export type MoveCandidateInput = z.infer<typeof moveCandidateSchema>;

/** Rejecting a candidate from whatever stage they are in: only the reason, the server knows whether the pipeline has a "Cancelled" stage to move them into. */
export const rejectCandidateSchema = moveCandidateSchema.omit({ stage_id: true });
