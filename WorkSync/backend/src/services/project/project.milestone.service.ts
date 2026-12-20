import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { milestoneRepository as repo } from '../../repositories/project/project.milestone.repository.js';
import { projectRepository } from '../../repositories/project/project.project.repository.js';
import { milestoneCreateSchema, milestoneUpdateSchema, type MilestoneQuery } from '../../validators/project/project.milestone.validator.js';
import type { ResolvedAccess, ScopeCtx } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { assertCanCreateIn, audit, projectChanged } from './project.shared.js';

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

/** Project → Milestones: a dated checkpoint inside a project. "own" scope sees only the milestones of projects they are a member of. */
export const milestoneService = {
  async list(access: ResolvedAccess, query: MilestoneQuery) {
    const ctx = accessService.require(access, keys.view);
    const { rows, total } = await repo.list(ctx, query);
    return { data: rows, total, page: query.page, per_page: query.per_page };
  },

  async get(access: ResolvedAccess, id: number) {
    return findOr404(id, accessService.require(access, keys.view));
  },

  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const input = milestoneCreateSchema.parse(body);
    if (!(await projectRepository.exists(input.project_id))) throw invalid({ project_id: 'This project no longer exists. Choose another one.' });
    await assertCanCreateIn(actor.access, input.project_id, keys.create, 'a milestone');
    const id = await repo.create(input, actor.userId);
    await audit(actor, 'milestone', 'create', id, { title: input.title, project_id: input.project_id });
    projectChanged();
    return mustFind(id);
  },

  async update(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    await findOr404(id, ctx);
    const input = milestoneUpdateSchema.parse(body);
    await repo.update(id, input);
    await audit(actor, 'milestone', 'update', id, { title: input.title });
    projectChanged();
    return mustFind(id);
  },

  async usage(access: ResolvedAccess, id: number): Promise<DeleteUsage> {
    const ctx = accessService.require(access, keys.delete);
    const milestone = await findOr404(id, ctx);
    return { record_label: milestone.title, blocked: [], related: [] };
  },

  async remove(actor: Actor, id: number) {
    const ctx = accessService.require(actor.access, keys.delete);
    const milestone = await findOr404(id, ctx);
    await repo.remove(id);
    await audit(actor, 'milestone', 'delete', id, { title: milestone.title });
    projectChanged();
    return { id };
  },
};
