import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { auditService } from '../audit/audit.log.service.js';
import type { Actor } from '../shared/service.helpers.js';

/** One line in the audit log, e.g. audit(actor, 'source', 'create', 7, { name }) → the audit action "source create" of the recruitment module. */
export const audit = (actor: Actor, entity: string, what: string, targetId: number | null, details: Record<string, unknown>) =>
  auditService.record({ actorId: actor.userId, action: `recruitment.${entity}.${what}`, targetType: `recruitment_${entity}`, targetId, ip: actor.ip ?? null, details });

/** Same, for an action a scheduled job takes with no signed-in actor (e.g. the auto-close job). */
export const auditSystem = (entity: string, what: string, targetId: number | null, details: Record<string, unknown>) =>
  auditService.record({ actorId: null, action: `recruitment.${entity}.${what}`, targetType: `recruitment_${entity}`, targetId, ip: null, details });

/** Every open Recruitment screen reloads its lists when anything in the module changes (the `recruitment` live topic). */
export const recruitmentChanged = () => liveEvents.publish(LIVE_TOPICS.recruitment);
