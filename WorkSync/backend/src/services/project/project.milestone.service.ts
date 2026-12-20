import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { milestoneRepository as repo } from '../../repositories/project/project.milestone.repository.js';
import { projectRepository } from '../../repositories/project/project.project.repository.js';
import { milestoneCreateSchema, milestoneUpdateSchema, type MilestoneQuery } from '../../validators/project/project.milestone.validator.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { Milestone } from '../../types/project/project.types.js';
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

/** Only the milestone's own creator may change or remove it — even the project's manager just views one a member created. */
function assertIsCreator(actor: Actor, milestone: Milestone) {
  if (actor.access.all) return;
  if (milestone.created_by !== actor.userId) throw AppError.forbidden('Only the person who created this milestone can change or delete it.');
}

/** Row flags: edit/delete only for the milestone's own creator. */
function withCan(actor: Actor, milestone: Milestone): Milestone & { can: { edit: boolean; delete: boolean } } {
  const mine = actor.access.all || milestone.created_by === actor.userId;
  return { ...milestone, can: { edit: mine, delete: mine } };
}

/**
 * Project → Milestones: a dated checkpoint inside a project. "My Milestones" (own tab) sees every milestone of a project they are a
 * member of — this is the one place a plain member also creates something of their own: anyone in the project may add a milestone, but
 * only its own creator may edit or delete it afterwards (never the project's manager, unless they made it themselves). A project manager
 * also gets a "Team Milestones" tab, narrowed to only the projects they manage — every milestone there, whoever created it, view only
 * unless they are its creator.
 */
export const milestoneService = {
  async list(actor: Actor, query: MilestoneQuery) {
    const ctx = accessService.require(actor.access, keys.view);
    const { rows, total } = await repo.list(ctx, query);
    return { data: rows.map((row) => withCan(actor, row)), total, page: query.page, per_page: query.per_page };
  },

  async get(actor: Actor, id: number) {
    const milestone = await findOr404(id, accessService.require(actor.access, keys.view));
    return withCan(actor, milestone);
  },

  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const input = milestoneCreateSchema.parse(body);
    if (!(await projectRepository.exists(input.project_id))) throw invalid({ project_id: 'This project no longer exists. Choose another one.' });
    await assertCanCreateIn(actor.access, input.project_id, keys.create, 'a milestone');
    const id = await repo.create(input, actor.userId);
    await audit(actor, 'milestone', 'create', id, { title: input.title, project_id: input.project_id });
    projectChanged();
    return withCan(actor, await mustFind(id));
  },

  async update(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    const milestone = await findOr404(id, ctx);
    assertIsCreator(actor, milestone);
    const input = milestoneUpdateSchema.parse(body);
    await repo.update(id, input);
    await audit(actor, 'milestone', 'update', id, { title: input.title });
    projectChanged();
    return withCan(actor, await mustFind(id));
  },

  async usage(actor: Actor, id: number): Promise<DeleteUsage> {
    const ctx = accessService.require(actor.access, keys.delete);
    const milestone = await findOr404(id, ctx);
    assertIsCreator(actor, milestone);
    return { record_label: milestone.title, blocked: [], related: [] };
  },

  async remove(actor: Actor, id: number) {
    const ctx = accessService.require(actor.access, keys.delete);
    const milestone = await findOr404(id, ctx);
    assertIsCreator(actor, milestone);
    await repo.remove(id);
    await audit(actor, 'milestone', 'delete', id, { title: milestone.title });
    projectChanged();
    return { id };
  },
};
