import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { pastDateProblem } from '../../utils/dateRules.js';
import { accessService } from '../access/access.service.js';
import { lookupRepository } from '../../repositories/employee/employee.lookup.repository.js';
import { projectRepository as repo } from '../../repositories/project/project.project.repository.js';
import { projectSchema, type ProjectQuery } from '../../validators/project/project.project.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { Project } from '../../types/project/project.types.js';
import type { DeleteUsage } from '../../types/common.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { assertIsManagerOf, audit, isManagerOf, projectChanged } from './project.shared.js';

const keys = PERMISSION_KEYS.project;

async function findOr404(id: number, ctx: ScopeCtx) {
  const project = await repo.findById(id, ctx);
  if (!project) throw AppError.notFound('This project no longer exists, or is outside what you may view. Reload the list to see the current ones.');
  return project;
}

/** No scope check: for returning a record right after the actor's own write, whose authorization was already checked. */
async function mustFind(id: number) {
  const project = await repo.findById(id);
  if (!project) throw AppError.notFound('This project no longer exists.');
  return project;
}

/** Start and end date, each only checked against the past when it is being newly set or changed (see `pastDateProblem`). */
function dateProblems(input: { start_date: string | null; end_date: string | null }, previous?: { start_date: string | null; end_date: string | null }) {
  const errors: Record<string, string> = {};
  const start = pastDateProblem('start date', input.start_date, previous?.start_date);
  const end = pastDateProblem('end date', input.end_date, previous?.end_date);
  if (start) errors.start_date = start;
  if (end) errors.end_date = end;
  return errors;
}

/** The chosen members must still be active employees. */
async function checkPeople(memberIds: number[]) {
  if (!memberIds.length) return;
  const found = await repo.employeesExist(memberIds);
  const missing = memberIds.filter((id) => !found.has(id));
  if (missing.length) throw invalid({ member_ids: 'One of the chosen people no longer exists or is inactive. Reload and choose again.' });
}

/** Row flags the list and the details window use to show Edit/Delete only to the project's own manager (handled per project.shared.ts). */
async function withCan(access: ResolvedAccess, project: Project): Promise<Project & { can: { edit: boolean; delete: boolean } }> {
  const manager = await isManagerOf(access, project.id);
  return { ...project, can: { edit: manager, delete: manager } };
}

/**
 * Project → Projects: a piece of work with its own dates, status and the one manager who created it. "own" view sees the projects you are a
 * member of — one list, no second "Team" tab for a reporting manager: a plain member only ever views a project, its own manager creates and
 * manages it, whatever their system role — see this module's shared `assertIsManagerOf`.
 */
export const projectService = {
  /**
   * Every active employee company-wide: who the Members field offers when creating or editing a project (a project's roster is not an
   * HR-ladder relationship, it is chosen freely from the whole company — see project.permissions.ts), and who the Projects list resolves
   * a project's manager/member ids against for its detail view, for anyone who can see a project at all.
   */
  async memberCandidates(access: ResolvedAccess) {
    accessService.require(access, keys.view);
    return (await lookupRepository.peopleInScope({ scope: 'all', employeeId: null })).employees;
  },

  async list(access: ResolvedAccess, query: ProjectQuery) {
    const ctx = accessService.require(access, keys.view);
    const { rows, total } = await repo.list(ctx, query);
    const data = await Promise.all(rows.map((row) => withCan(access, row)));
    return { data, total, page: query.page, per_page: query.per_page };
  },

  async get(access: ResolvedAccess, id: number) {
    const project = await findOr404(id, accessService.require(access, keys.view));
    return withCan(access, project);
  },

  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const employeeId = actor.access.employeeId;
    if (!employeeId) throw AppError.forbidden('The Super Admin has no employee record, so there is nothing to make the project\'s manager.');
    const input = projectSchema.parse(body);
    const dateErrors = dateProblems(input);
    if (Object.keys(dateErrors).length) throw invalid(dateErrors);
    const memberIds = input.member_ids.filter((id) => id !== employeeId);
    await checkPeople(memberIds);
    const { title, description, start_date, end_date, status } = input;
    const id = await repo.create({ title, description, start_date, end_date, status }, employeeId, memberIds, actor.userId);
    await audit(actor, 'project', 'create', id, { title });
    projectChanged();
    return withCan(actor.access, await mustFind(id));
  },

  async update(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    const project = await findOr404(id, ctx);
    await assertIsManagerOf(actor.access, id, 'this project');
    const input = projectSchema.parse(body);
    const dateErrors = dateProblems(input, project);
    if (Object.keys(dateErrors).length) throw invalid(dateErrors);
    const memberIds = input.member_ids.filter((memberId) => !project.manager_ids.includes(memberId));
    await checkPeople(memberIds);
    const { title, description, start_date, end_date, status } = input;
    await repo.update(id, { title, description, start_date, end_date, status }, memberIds);
    await audit(actor, 'project', 'update', id, { title });
    projectChanged();
    return withCan(actor.access, await mustFind(id));
  },

  async usage(access: ResolvedAccess, id: number): Promise<DeleteUsage> {
    const ctx = accessService.require(access, keys.delete);
    const project = await findOr404(id, ctx);
    await assertIsManagerOf(access, id, 'this project');
    const usage = await repo.usage(id);
    return {
      record_label: project.title,
      blocked: [],
      related: [
        { key: 'members', label: 'Members', count: usage.memberCount },
        { key: 'tasks', label: 'Tasks', count: usage.taskCount },
        { key: 'milestones', label: 'Milestones', count: usage.milestoneCount },
      ],
    };
  },

  async remove(actor: Actor, id: number) {
    const ctx = accessService.require(actor.access, keys.delete);
    const project = await findOr404(id, ctx);
    await assertIsManagerOf(actor.access, id, 'this project');
    await repo.remove(id);
    await audit(actor, 'project', 'delete', id, { title: project.title });
    projectChanged();
    return { id };
  },
};
