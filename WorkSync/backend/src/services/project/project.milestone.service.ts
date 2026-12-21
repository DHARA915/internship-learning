import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { pastDateProblem } from '../../utils/dateRules.js';
import { accessService } from '../access/access.service.js';
import { milestoneRepository as repo } from '../../repositories/project/project.milestone.repository.js';
import { projectRepository } from '../../repositories/project/project.project.repository.js';
import { milestoneCreateSchema, milestoneUpdateSchema, type MilestoneQuery } from '../../validators/project/project.milestone.validator.js';
import type { ResolvedAccess, ScopeCtx } from '../../types/access/access.types.js';
import type { Milestone } from '../../types/project/project.types.js';
import type { DeleteUsage } from '../../types/common.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { assertCanCreateIn, assertIsManagerOf, audit, isManagerOf, projectChanged } from './project.shared.js';

const keys = PERMISSION_KEYS.milestone;

async function findOr404(id: number, ctx: ScopeCtx) {
  const milestone = await repo.findById(id, ctx);
  if (!milestone) throw AppError.notFound('This milestone no longer exists, or is outside what you may view. Reload the list to see the current ones.');
  return milestone;
}

/** No scope check: for returning a record right after the actor's own write, whose authorization was already checked. */
async function mustFind(id: number) {
  const milestone = await repo.findById(id);
  if (!milestone) throw AppError.notFound('This milestone no longer exists.');
  return milestone;
}

/** Row flags: full edit/delete only for the milestone's own project manager — the same tier as Project and Task. */
async function withCan(access: ResolvedAccess, milestone: Milestone): Promise<Milestone & { can: { edit: boolean; delete: boolean } }> {
  const manager = await isManagerOf(access, milestone.project_id);
  return { ...milestone, can: { edit: manager, delete: manager } };
}

/**
 * Project → Milestones: a dated checkpoint inside a project, the manager's job like Project and Task. "My Milestones" (own tab) sees
 * every milestone of a project they are a member of — a plain member only ever views one, never creates, edits or deletes it. A project's
 * own manager also gets a "Team Milestones" tab, narrowed to only the projects they manage, where Create Milestone lives.
 */
export const milestoneService = {
  async list(actor: Actor, query: MilestoneQuery) {
    const ctx = accessService.require(actor.access, keys.view);
    const { rows, total } = await repo.list(ctx, query);
    const data = await Promise.all(rows.map((row) => withCan(actor.access, row)));
    return { data, total, page: query.page, per_page: query.per_page };
  },

  async get(actor: Actor, id: number) {
    const milestone = await findOr404(id, accessService.require(actor.access, keys.view));
    return withCan(actor.access, milestone);
  },

  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const input = milestoneCreateSchema.parse(body);
    const dueDateProblem = pastDateProblem('due date', input.due_date);
    if (dueDateProblem) throw invalid({ due_date: dueDateProblem });
    if (!(await projectRepository.exists(input.project_id))) throw invalid({ project_id: 'This project no longer exists. Choose another one.' });
    await assertCanCreateIn(actor.access, input.project_id, keys.create, 'a milestone');
    await assertIsManagerOf(actor.access, input.project_id, 'this project');
    const id = await repo.create(input, actor.userId);
    await audit(actor, 'milestone', 'create', id, { title: input.title, project_id: input.project_id });
    projectChanged();
    return withCan(actor.access, await mustFind(id));
  },

  async update(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    const milestone = await findOr404(id, ctx);
    await assertIsManagerOf(actor.access, milestone.project_id, 'this milestone');
    const input = milestoneUpdateSchema.parse(body);
    const dueDateProblem = pastDateProblem('due date', input.due_date, milestone.due_date);
    if (dueDateProblem) throw invalid({ due_date: dueDateProblem });
    await repo.update(id, input);
    await audit(actor, 'milestone', 'update', id, { title: input.title });
    projectChanged();
    return withCan(actor.access, await mustFind(id));
  },

  async usage(actor: Actor, id: number): Promise<DeleteUsage> {
    const ctx = accessService.require(actor.access, keys.delete);
    const milestone = await findOr404(id, ctx);
    await assertIsManagerOf(actor.access, milestone.project_id, 'this milestone');
    return { record_label: milestone.title, blocked: [], related: [] };
  },

  async remove(actor: Actor, id: number) {
    const ctx = accessService.require(actor.access, keys.delete);
    const milestone = await findOr404(id, ctx);
    await assertIsManagerOf(actor.access, milestone.project_id, 'this milestone');
    await repo.remove(id);
    await audit(actor, 'milestone', 'delete', id, { title: milestone.title });
    projectChanged();
    return { id };
  },
};
