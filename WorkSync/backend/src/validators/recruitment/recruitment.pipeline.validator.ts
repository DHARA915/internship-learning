import { z } from 'zod';

const id = z.coerce.number().int().positive();

/** Moving a candidate to another stage on the Pipeline board; a reason is required only when the destination is a "Cancelled" stage (checked in the service, since it depends on the stage's type). */
export const moveCandidateSchema = z.object({
  stage_id: id,
  rejection_reason_id: id.optional(),
});
export type MoveCandidateInput = z.infer<typeof moveCandidateSchema>;
