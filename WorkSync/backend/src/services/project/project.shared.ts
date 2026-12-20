import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { projectRepository } from '../../repositories/project/project.project.repository.js';
import { auditService } from '../audit/audit.log.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { Actor } from '../shared/service.helpers.js';

/** One line in the audit log, e.g. audit(actor, 'project', 'create', 7, { title }) → the audit action "project create" of the Project module. */
export const audit = (actor: Actor, entity: string, what: string, targetId: number | null, details: Record<string, unknown>) =>
  auditService.record({ actorId: actor.userId, action: `project.${entity}.${what}`, targetType: `project_${entity}`, targetId, ip: actor.ip ?? null, details });

/** Every open Project screen reloads its lists when anything in the module changes (the `project` live topic). */
export const projectChanged = () => liveEvents.publish(LIVE_TOPICS.project);

/**
 * Shared by every submodule that creates something inside a project (a task, a milestone, ...): with "own" scope, it can only be added to a
 * project the actor is themselves a member of; "all" scope (HR) may add to any project. `createKey` is that submodule's own create permission.
 */
export async function assertCanCreateIn(access: ResolvedAccess, projectId: number, createKey: string, noun: string): Promise<void> {
  if (accessService.scopeOf(access, createKey) === 'all') return;
  const employeeId = access.employeeId;
  if (!employeeId || !(await projectRepository.isMember(projectId, employeeId))) {
    throw AppError.forbidden(`You are not a member of that project, so you cannot add ${noun} to it.`);
  }
}

/**
 * This module is handled mainly by a project's own manager: editing or deleting the project itself, and fully editing or deleting its
 * tasks (not just moving a task's status), is reserved for the one person who is that project's manager — never a plain member, whatever
 * their system role, and the Super Admin excepted. `noun` names what is being changed, e.g. "this project" or "this task".
 */
export async function assertIsManagerOf(access: ResolvedAccess, projectId: number, noun: string): Promise<void> {
  if (access.all) return;
  const employeeId = access.employeeId;
  if (!employeeId || !(await projectRepository.isManager(projectId, employeeId))) {
    throw AppError.forbidden(`Only ${noun}'s manager can do that.`);
  }
}

/** Whether this employee may only view (never edit or delete) a record whose per-row rights depend on being its project's manager. */
export async function isManagerOf(access: ResolvedAccess, projectId: number): Promise<boolean> {
  if (access.all) return true;
  const employeeId = access.employeeId;
  return !!employeeId && projectRepository.isManager(projectId, employeeId);
}
