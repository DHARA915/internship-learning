import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { recruitmentRepository as repo } from '../../repositories/recruitment/recruitment.recruitment.repository.js';
import {
  recruitmentCreateSchema, recruitmentStageReorderSchema, recruitmentStageSchema, recruitmentUpdateSchema,
  type RecruitmentQuery,
} from '../../validators/recruitment/recruitment.recruitment.validator.js';
import type { RecruitmentStage } from '../../types/recruitment/recruitment.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { audit, recruitmentChanged } from './recruitment.shared.js';

const keys = PERMISSION_KEYS.recruitment;

const today = () => new Date().toISOString().slice(0, 10);

/** A newly chosen start date can never be in the past; a start date already on the recruitment is left as it is until someone picks a different one. */
function checkStartDate(startDate: string | null, previousStartDate?: string | null) {
  if (!startDate || startDate === previousStartDate) return;
  if (startDate < today()) throw invalid({ start_date: `Choose a start date that is today or later; ${startDate} has already passed.` });
}

async function findOr404(id: number) {
  const recruitment = await repo.findById(id);
  if (!recruitment) throw AppError.notFound('This recruitment no longer exists. Reload the list to see the current ones.');
  return recruitment;
}

async function findStageOr404(id: number) {
  const stage = await repo.findStageById(id);
  if (!stage) throw AppError.notFound('This stage no longer exists. Reload the list to see the current stages.');
  return stage;
}

/** The chosen managers must still be active employees. */
async function checkManagers(managerIds: number[]) {
  if (!managerIds.length) return;
  const found = await repo.employeesExist(managerIds);
  const missing = managerIds.filter((managerId) => !found.has(managerId));
  if (missing.length) throw invalid({ manager_ids: 'One of the chosen employees no longer exists or is inactive. Reload and choose again.' });
}

/**
 * A stage manager must also hold Recruitment Pipeline access (the "own" scope a reporting manager is granted, or HR's company-wide one) — otherwise being
 * listed here does nothing: the person still can't open the Pipeline board or move a candidate, since the server re-checks that permission on every request.
 */
async function checkStageManagers(managerIds: number[]) {
  if (!managerIds.length) return;
  await checkManagers(managerIds);
  const holders = await accessService.employeesHolding(PERMISSION_KEYS.recruitmentPipeline.edit);
  const unqualified = managerIds.filter((managerId) => !holders.has(managerId));
  if (unqualified.length) {
    const names = (await repo.employeesBasicInfo(unqualified)).map((employee) => employee.name);
    throw invalid({ manager_ids: `${names.join(', ')} ${names.length === 1 ? 'does' : 'do'} not have Recruitment Pipeline access yet, so they could not see or work this stage. Grant them the Reporting Manager role (or an HR role) first.` });
  }
}

/** First stage must be where candidates start, last must be where they are hired — checked whenever the stage list changes. */
function assertStageOrder(stages: { stage_type: string }[]) {
  if (stages.length === 0) return;
  if (stages.length === 1) throw AppError.conflict('A pipeline needs at least an "Initial" stage and a "Hired" stage.');
  if (stages.at(0)!.stage_type !== 'initial') throw AppError.conflict('The first stage must be an "Initial" stage.');
  if (stages.at(-1)!.stage_type !== 'hired') throw AppError.conflict('The last stage must be a "Hired" stage.');
}

/** Recruitment → Recruitments: a hiring drive opened for one Open Job, its stages and managers. HR executive creates and edits; HR manager and Admin also delete. */
export const recruitmentService = {
  /** Lists recruitments (hiring drives). */
  async list(access: ResolvedAccess, query: RecruitmentQuery) {
    accessService.require(access, keys.view);
    const { rows, total } = await repo.list(query);
    return { data: rows, total, page: query.page, per_page: query.per_page };
  },

  /** One recruitment by id. */
  async get(access: ResolvedAccess, id: number) {
    accessService.require(access, keys.view);
    return findOr404(id);
  },

  /** Opens a recruitment for an open job (the job must be Open and have no recruitment yet — a job may have only one, ever) and copies Stage Templates into its starting pipeline. */
  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const input = recruitmentCreateSchema.parse(body);
    const job = await repo.openJob(input.open_job_id);
    if (!job) throw invalid({ open_job_id: 'This job no longer exists. Choose another one.' });
    if (job.status !== 'open') throw AppError.conflict('A recruitment can only be opened for a job that is Open.');
    if (await repo.hasRecruitment(input.open_job_id)) throw AppError.conflict('This job already has a recruitment. Edit it instead of opening a new one.');
    checkStartDate(input.start_date);
    await checkManagers(input.manager_ids);
    const { open_job_id, title, description, start_date, manager_ids } = input;
    const id = await repo.create({ open_job_id, title, description, start_date }, manager_ids, actor.userId);
    await audit(actor, 'recruitment', 'create', id, { title: input.title });
    recruitmentChanged();
    return findOr404(id);
  },

  /** Updates a recruitment's details and status; reopening checks the job has no other open recruitment, closing stamps `closed_at`. */
  async update(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    const current = await findOr404(id);
    const input = recruitmentUpdateSchema.parse(body);
    checkStartDate(input.start_date, current.start_date);
    await checkManagers(input.manager_ids);
    const closing = current.status === 'open' && input.status === 'closed';
    if (input.status === 'open' && current.open_job_status !== 'open') {
      throw AppError.conflict(`"${current.open_job_title}" is ${current.open_job_status === 'draft' ? 'still a draft' : 'closed'}, so its recruitment can't be open. Open the job first.`);
    }
    if (current.status === 'closed' && input.status === 'open' && await repo.hasOpenRecruitment(current.open_job_id, id)) {
      throw AppError.conflict('This job already has another open recruitment. Close it before reopening this one.');
    }
    const { title, description, start_date, status, manager_ids } = input;
    await repo.update(id, { title, description, start_date, status }, manager_ids, closing);
    await audit(actor, 'recruitment', 'update', id, { title: input.title, status: input.status });
    recruitmentChanged();
    return findOr404(id);
  },

  /** What deleting this recruitment would affect, for the delete-confirmation dialog: candidates in it (blocking) and its managers and stages (removed with it). */
  async usage(access: ResolvedAccess, id: number): Promise<DeleteUsage> {
    accessService.require(access, keys.delete);
    const recruitment = await findOr404(id);
    const usage = await repo.usage(id);
    return {
      record_label: recruitment.title,
      blocked: [{ key: 'candidates', label: 'Candidates', count: usage.candidateCount, items: usage.candidates.map((candidate) => ({ label: candidate.name, sublabel: candidate.email })) }],
      related: [
        { key: 'managers', label: 'Recruitment Managers', count: usage.managerCount },
        { key: 'stages', label: 'Pipeline Stages', count: usage.stageCount },
      ],
      blocked_hint: 'Close the recruitment instead of deleting it while it still has candidates.',
    };
  },

  /** Deletes a recruitment; refused while it still has candidates in it. */
  async remove(actor: Actor, id: number) {
    accessService.require(actor.access, keys.delete);
    const recruitment = await findOr404(id);
    const { candidateCount } = await repo.usage(id);
    if (candidateCount > 0) {
      throw AppError.conflict(`"${recruitment.title}" still has ${candidateCount} candidate${candidateCount === 1 ? '' : 's'} in it. Close it instead of deleting it.`);
    }
    await repo.remove(id);
    await audit(actor, 'recruitment', 'delete', id, { title: recruitment.title });
    recruitmentChanged();
    return { id };
  },

  // --- Stages (part of editing a recruitment) ---

  /** Who the Stage Managers field may offer: active employees who actually hold Recruitment Pipeline access (a reporting manager, or HR) — anyone else would be listed for nothing. */
  async stageManagerCandidates(access: ResolvedAccess) {
    accessService.require(access, keys.edit);
    const holders = await accessService.employeesHolding(PERMISSION_KEYS.recruitmentPipeline.edit);
    return repo.employeesBasicInfo([...holders]);
  },

  /** Lists a recruitment's pipeline stages. */
  async listStages(access: ResolvedAccess, recruitmentId: number) {
    accessService.require(access, keys.view);
    await findOr404(recruitmentId);
    return repo.listStages(recruitmentId);
  },

  /** Adds a stage, inserted at the given (or next) order; the whole pipeline must still start "initial" and end "hired". */
  async createStage(actor: Actor, recruitmentId: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    await findOr404(recruitmentId);
    const input = recruitmentStageSchema.parse(body);
    await checkStageManagers(input.manager_ids);
    const sequence = input.sequence ?? await repo.nextStageSequence(recruitmentId);
    await assertSequenceFree(recruitmentId, sequence);
    const existing = await repo.listStages(recruitmentId);
    assertStageOrder(insertAt(existing, sequence, { stage_type: input.stage_type }));
    const id = await repo.createStage(recruitmentId, { name: input.name, stage_type: input.stage_type, sequence }, input.manager_ids);
    await audit(actor, 'recruitment_stage', 'create', id, { name: input.name, recruitment_id: recruitmentId });
    recruitmentChanged();
    return findStageOr404(id);
  },

  /** Edits a stage's name, type, order or managers; re-checks the pipeline still starts "initial" and ends "hired". */
  async updateStage(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    const current = await findStageOr404(id);
    const input = recruitmentStageSchema.parse(body);
    await checkStageManagers(input.manager_ids);
    const sequence = input.sequence ?? current.sequence;
    await assertSequenceFree(current.recruitment_id, sequence, id);
    const existing = await repo.listStages(current.recruitment_id);
    assertStageOrder(replaceAt(existing, id, sequence, { stage_type: input.stage_type }));
    await repo.updateStage(id, { name: input.name, stage_type: input.stage_type, sequence }, input.manager_ids);
    await audit(actor, 'recruitment_stage', 'update', id, { name: input.name });
    recruitmentChanged();
    return findStageOr404(id);
  },

  /** What deleting this stage would affect, for the delete-confirmation dialog: candidates in it (blocking) and its managers (removed with it). */
  async stageUsage(actor: Actor, id: number): Promise<DeleteUsage> {
    accessService.require(actor.access, keys.edit);
    const stage = await findStageOr404(id);
    const recruitment = await findOr404(stage.recruitment_id);
    const usage = await repo.stageUsage(id);
    return {
      record_label: `${stage.name} (${recruitment.title})`,
      blocked: [{ key: 'candidates', label: 'Candidates', count: usage.candidateCount, items: usage.candidates.map((candidate) => ({ label: candidate.name, sublabel: candidate.email })) }],
      related: [{ key: 'managers', label: 'Stage Managers', count: usage.managers.length, items: usage.managers.map((manager) => ({ label: manager.name })) }],
      blocked_hint: 'Move these candidates to another stage before deleting it.',
    };
  },

  /** Removes a stage; refused if the remaining stages would no longer start "initial" and end "hired", or candidates are still in it. */
  async removeStage(actor: Actor, id: number) {
    accessService.require(actor.access, keys.edit);
    const stage = await findStageOr404(id);
    const existing = await repo.listStages(stage.recruitment_id);
    assertStageOrder(existing.filter((row) => row.id !== id));
    const { candidateCount } = await repo.stageUsage(id);
    if (candidateCount > 0) {
      throw AppError.conflict(`"${stage.name}" still has ${candidateCount} candidate${candidateCount === 1 ? '' : 's'} in it. Move them to another stage first.`);
    }
    await repo.removeStage(id);
    await audit(actor, 'recruitment_stage', 'delete', id, { name: stage.name });
    recruitmentChanged();
    return { id };
  },

  /** Drags the pipeline stages into a new order; the set of ids must be exactly the recruitment's current stages, still starting "initial" and ending "hired". */
  async reorderStages(actor: Actor, recruitmentId: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    await findOr404(recruitmentId);
    const { stage_ids } = recruitmentStageReorderSchema.parse(body);
    const existing = await repo.listStages(recruitmentId);
    const byId = new Map(existing.map((stage) => [stage.id, stage]));
    if (stage_ids.length !== existing.length || stage_ids.some((id) => !byId.has(id))) {
      throw AppError.conflict('The stage list has changed. Reload and try again.');
    }
    assertStageOrder(stage_ids.map((id) => ({ stage_type: byId.get(id)!.stage_type })));
    await repo.reorderStages(recruitmentId, stage_ids);
    await audit(actor, 'recruitment_stage', 'reorder', recruitmentId, {});
    recruitmentChanged();
    return repo.listStages(recruitmentId);
  },
};

async function assertSequenceFree(recruitmentId: number, sequence: number, exceptId?: number) {
  const holder = await repo.findStageBySequence(recruitmentId, sequence, exceptId);
  if (holder) throw invalid({ sequence: `Order ${sequence} is already used by "${holder.name}". Choose another order, or leave it empty to add the stage last.` });
}

/** The stage list as it would be after inserting a new stage at `sequence`, ordered, for the invariant check. */
function insertAt(stages: RecruitmentStage[], sequence: number, added: { stage_type: string }) {
  const ordered: { sequence: number; stage_type: string }[] = [...stages.map((stage) => ({ sequence: stage.sequence, stage_type: stage.stage_type })), { sequence, stage_type: added.stage_type }];
  return ordered.sort((a, b) => a.sequence - b.sequence);
}

/** The stage list as it would be after editing one stage, ordered, for the invariant check. */
function replaceAt(stages: RecruitmentStage[], id: number, sequence: number, edited: { stage_type: string }) {
  const ordered: { sequence: number; stage_type: string }[] = stages.map((stage) => (stage.id === id ? { sequence, stage_type: edited.stage_type } : { sequence: stage.sequence, stage_type: stage.stage_type }));
  return ordered.sort((a, b) => a.sequence - b.sequence);
}
