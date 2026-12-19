import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { projectRepository as repo } from '../../repositories/project/project.project.repository.js';
import { projectSchema, type ProjectQuery } from '../../validators/project/project.project.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { audit, projectChanged } from './project.shared.js';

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

/** The chosen managers and members must still be active employees, and one person cannot be both. */
async function checkPeople(managerIds: number[], memberIds: number[]) {
  const ids = [...new Set([...managerIds, ...memberIds])];
  if (!ids.length) return;
  const found = await repo.employeesExist(ids);
  const missing = ids.filter((id) => !found.has(id));
  if (missing.length) throw invalid({ member_ids: 'One of the chosen people no longer exists or is inactive. Reload and choose again.' });
}

/** Project → Projects: a piece of work with its own dates, status and members. "own" scope sees only the projects they are a member of. */
export const projectService = {
  async list(access: ResolvedAccess, query: ProjectQuery) {
    const ctx = accessService.require(access, keys.view);
    const { rows, total } = await repo.list(ctx, query);
    return { data: rows, total, page: query.page, per_page: query.per_page };
  },

  async get(access: ResolvedAccess, id: number) {
    return findOr404(id, accessService.require(access, keys.view));
  },

  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const input = projectSchema.parse(body);
    await checkPeople(input.manager_ids, input.member_ids);
    const { title, description, start_date, end_date, status, member_ids } = input;
    // Whoever creates the project is on it: with "own" view scope they could otherwise create a project they can never see again.
    const employeeId = actor.access.employeeId;
    const manager_ids = employeeId && ![...input.manager_ids, ...member_ids].includes(employeeId) ? [...input.manager_ids, employeeId] : input.manager_ids;
    const id = await repo.create({ title, description, start_date, end_date, status }, manager_ids, member_ids, actor.userId);
    await audit(actor, 'project', 'create', id, { title });
    projectChanged();
    return mustFind(id);
  },

  async update(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    await findOr404(id, ctx);
    const input = projectSchema.parse(body);
    await checkPeople(input.manager_ids, input.member_ids);
    const { title, description, start_date, end_date, status, manager_ids, member_ids } = input;
    await repo.update(id, { title, description, start_date, end_date, status }, manager_ids, member_ids);
    await audit(actor, 'project', 'update', id, { title });
    projectChanged();
    // Not re-checked against `ctx`'s scope: the editor may have just removed themselves from the project's members.
    return mustFind(id);
  },

  async usage(access: ResolvedAccess, id: number): Promise<DeleteUsage> {
    const ctx = accessService.require(access, keys.delete);
    const project = await findOr404(id, ctx);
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
    await repo.remove(id);
    await audit(actor, 'project', 'delete', id, { title: project.title });
    projectChanged();
    return { id };
  },
};
