import { z } from 'zod';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined);
const optionalId = z.coerce.number().int().positive().optional().catch(undefined);

/**
 * Asset History list: search, with employee / returned, the condition it came back in, the assigned dates and paging. `employee_id` is
 * the Employee profile's "Assets" tab, for HR looking at one specific employee's hand-over history.
 */
export const assetHistoryQuerySchema = z.object({
  status: z.enum(['with_employee', 'returned']).optional().catch(undefined),
  condition: z.enum(['healthy', 'minor', 'major', 'lost']).optional().catch(undefined),
  assigned_from: day, assigned_to: day,
  employee_id: optionalId,
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).catch(1).default(1),
  per_page: z.coerce.number().int().min(1).max(100).catch(20).default(20),
});
export type AssetHistoryQuery = z.infer<typeof assetHistoryQuerySchema>;
