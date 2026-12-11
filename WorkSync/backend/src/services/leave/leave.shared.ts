import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { AppError } from '../../utils/AppError.js';
import { auditService } from '../audit/audit.log.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

/** Who is acting: the signed-in user, what they may do, and where from (for the audit log). */
export type Actor = { userId: number; access: ResolvedAccess; ip?: string | null };

/** One line in the audit log, e.g. audit(actor, 'holiday', 'create', 7, { name }) → action `leave.holiday.create`. */
export const audit = (actor: Actor, entity: string, what: string, targetId: number | null, details: Record<string, unknown>) =>
  auditService.record({ actorId: actor.userId, action: `leave.${entity}.${what}`, targetType: `leave_${entity}`, targetId, ip: actor.ip ?? null, details });

/** A form problem, shown under the field. */
export const invalid = (errors: Record<string, string>) => AppError.unprocessable('Please correct the highlighted fields', errors);

/** Approved leave shows on the Attendance screens (dashboard, calendar, lists, the clock), so anything that changes a request tells them to refresh. */
export const leaveChanged = () => liveEvents.publish(LIVE_TOPICS.attendance);
