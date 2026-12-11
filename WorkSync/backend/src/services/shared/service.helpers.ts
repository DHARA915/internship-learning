import { AppError } from '../../utils/AppError.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

/** Who is acting: the signed-in user, what they may do, and where from (for the audit log). */
export type Actor = { userId: number; access: ResolvedAccess; ip?: string | null };

/** A form problem, shown under the field. */
export const invalid = (errors: Record<string, string>) => AppError.unprocessable('Please correct the highlighted fields', errors);
