import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { auditService } from '../audit/audit.log.service.js';
import type { Actor } from '../shared/service.helpers.js';

/** One line in the audit log, e.g. audit(actor, 'salary_component', 'create', 7, { name }) → the action "payroll.salary_component.create". */
export const audit = (actor: Actor, entity: string, what: string, targetId: number | null, details: Record<string, unknown>) =>
  auditService.record({ actorId: actor.userId, action: `payroll.${entity}.${what}`, targetType: `payroll_${entity}`, targetId, ip: actor.ip ?? null, details });

/** Every open Payroll screen reloads its lists when anything in the module changes (the `payroll` live topic). */
export const payrollChanged = () => liveEvents.publish(LIVE_TOPICS.payroll);
