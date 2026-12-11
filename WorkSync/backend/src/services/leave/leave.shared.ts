import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { auditService } from '../audit/audit.log.service.js';
import { invalid, type Actor } from '../shared/service.helpers.js';

export { invalid, type Actor };

/** One line in the audit log, e.g. audit(actor, 'holiday', 'create', 7, { name }) → action `leave.holiday.create`. */
export const audit = (actor: Actor, entity: string, what: string, targetId: number | null, details: Record<string, unknown>) =>
  auditService.record({ actorId: actor.userId, action: `leave.${entity}.${what}`, targetType: `leave_${entity}`, targetId, ip: actor.ip ?? null, details });

/** Approved leave shows on the Attendance screens (dashboard, calendar, lists, the clock), so anything that changes a request tells them to refresh. */
export const leaveChanged = () => liveEvents.publish(LIVE_TOPICS.attendance);
