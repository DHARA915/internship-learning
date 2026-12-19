import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { auditService } from '../audit/audit.log.service.js';
import type { Actor } from '../shared/service.helpers.js';

/** One line in the audit log, e.g. audit(actor, 'project', 'create', 7, { title }) → the audit action "project create" of the Project module. */
export const audit = (actor: Actor, entity: string, what: string, targetId: number | null, details: Record<string, unknown>) =>
  auditService.record({ actorId: actor.userId, action: `project.${entity}.${what}`, targetType: `project_${entity}`, targetId, ip: actor.ip ?? null, details });

/** Every open Project screen reloads its lists when anything in the module changes (the `project` live topic). */
export const projectChanged = () => liveEvents.publish(LIVE_TOPICS.project);
