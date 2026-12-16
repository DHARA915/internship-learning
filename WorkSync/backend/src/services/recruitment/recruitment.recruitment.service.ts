import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { recruitmentRepository as repo } from '../../repositories/recruitment/recruitment.recruitment.repository.js';
import {
  recruitmentCreateSchema, recruitmentStageReorderSchema, recruitmentStageSchema, recruitmentUpdateSchema,
  type RecruitmentQuery, type RecruitmentStageDraft,
} from '../../validators/recruitment/recruitment.recruitment.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';
import type { RecruitmentStage } from '../../types/recruitment/recruitment.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { audit, recruitmentChanged } from './recruitment.shared.js';

const keys = PERMISSION_KEYS.recruitment;

const today = () => new Date().toISOString().slice(0, 10);

/**
 * A newly chosen start date can never be in the past, and can never come after the job's closing date (the application deadline: applications would
 * close before they open). A start date already on the recruitment is left as it is until someone picks a different one.
 */
function checkStartDate(startDate: string | null, closingDate: string | null, previousStartDate?: string | null) {
  if (!startDate || startDate === previousStartDate) return;
  if (startDate < today()) throw invalid({ start_date: `Choose a start date that is today or later; ${startDate} has already passed.` });
  if (closingDate && startDate > closingDate) throw invalid({ start_date: `The start date is after the job's closing date (${closingDate}). Choose a date on or before it, or move the job's closing date first.` });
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
 * The pipeline written in the form: every stage manager must still be an active employee, there must be an Initial stage (every new candidate starts in one), and a
 * saved stage can only be dropped when no candidate is in it. Stage ids must belong to this recruitment (`currentStages`; empty when opening a new one).
 */
async function checkStageDrafts(drafts: RecruitmentStageDraft[], currentStages: RecruitmentStage[] = []) {
  if (!drafts.some((draft) => draft.stage_type === 'initial')) throw invalid({ stages: 'Add an Initial stage: every new candidate starts in it.' });
  const managerIds = [...new Set(drafts.flatMap((draft) => draft.manager_ids))];
  if (managerIds.length) {
    const found = await repo.employeesExist(managerIds);
    if (managerIds.some((managerId) => !found.has(managerId))) throw invalid({ stages: 'One of the chosen stage managers no longer exists or is inactive. Reload and choose again.' });
  }
  const own = new Map(currentStages.map((stage) => [stage.id, stage]));
  if (drafts.some((draft) => draft.id && !own.has(draft.id))) throw AppError.conflict('The stage list has changed. Reload and try again.');
  const kept = new Set(drafts.flatMap((draft) => (draft.id ? [draft.id] : [])));
  for (const stage of currentStages.filter((currentStage) => !kept.has(currentStage.id))) {
    const { candidateCount } = await repo.stageUsage(stage.id);
    if (candidateCount > 0) throw AppError.conflict(`"${stage.name}" still has ${candidateCount} candidate${candidateCount === 1 ? '' : 's'} in it, so it can't be removed. Move them to another stage first.`);
  }
}

/**
 * Choosing who runs a recruitment is the HR manager's (and Admin's) decision: it takes `recruitment.recruitment.manage`. Anyone else with edit access may
 * open or edit the recruitment as long as the managers stay exactly as they are.
 */
function checkManagersChange(access: ResolvedAccess, chosen: number[], current: number[] = []) {
  if (accessService.can(access, keys.manage)) return;
  const same = chosen.length === current.length && chosen.every((managerId) => current.includes(managerId));
  if (!same) throw AppError.forbidden('Only an HR Manager or Admin can choose recruitment managers. Leave the managers as they are; they can change them.');
}

/** Recruitment → Recruitments: a hiring drive opened for one Open Job, its stages and managers. HR executive creates and edits; HR manager and Admin also delete. */
export const recruitmentService = {
  /** Lists recruitments (hiring drives). */
  async list(access: ResolvedAccess, query: RecruitmentQuery) {
    accessService.require(access, keys.view);
    const { rows, total } = await repo.list(query);
    return { data: rows, total, page: query.page, per_page: query.per_page };
  },

  /** What the Open Recruitment form offers: the open jobs still without a recruitment, and the Stage Templates its pipeline starts from. */
  async formOptions(access: ResolvedAccess) {
    accessService.require(access, keys.create);
    const [jobs, stageTemplates] = await Promise.all([repo.openableJobs(), repo.stageTemplates()]);
    return { jobs, stage_templates: stageTemplates };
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
    checkStartDate(input.start_date, job.closing_date);
    checkManagersChange(actor.access, input.manager_ids);
    await checkManagers(input.manager_ids);
    if (input.stages) await checkStageDrafts(input.stages);
    const { open_job_id, title, description, start_date, manager_ids } = input;
    const id = await repo.create({ open_job_id, title, description, start_date }, manager_ids, actor.userId, input.stages);
    await audit(actor, 'recruitment', 'create', id, { title: input.title });
    recruitmentChanged();
    return findOr404(id);
  },

  /** Updates a recruitment's details, managers and start date. Its status is never edited here: it follows its job (open job = open recruitment). */
  async update(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    const current = await findOr404(id);
    const input = recruitmentUpdateSchema.parse(body);
    checkStartDate(input.start_date, current.open_job_closing_date, current.start_date);
    checkManagersChange(actor.access, input.manager_ids, current.manager_ids);
    await checkManagers(input.manager_ids);
    if (input.stages) await checkStageDrafts(input.stages, await repo.listStages(id));
    const { title, description, start_date, manager_ids } = input;
    await repo.update(id, { title, description, start_date }, manager_ids, input.stages);
    await audit(actor, 'recruitment', 'update', id, { title: input.title, ...(input.stages ? { stages: input.stages.length } : {}) });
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

  /** Who the Stage Managers field offers: every active employee. Being a stage manager is what lets them see and move that stage's candidates, whatever their role. */
  async stageManagerCandidates(access: ResolvedAccess) {
    accessService.require(access, keys.edit);
    return repo.activeEmployeesBasicInfo();
  },

  /** Lists a recruitment's pipeline stages. */
  async listStages(access: ResolvedAccess, recruitmentId: number) {
    accessService.require(access, keys.view);
    await findOr404(recruitmentId);
    return repo.listStages(recruitmentId);
  },

  /** Adds a stage, at the given (or next) order. Stages can be in any order and of any type. */
  async createStage(actor: Actor, recruitmentId: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    await findOr404(recruitmentId);
    const input = recruitmentStageSchema.parse(body);
    await checkManagers(input.manager_ids);
    const sequence = input.sequence ?? await repo.nextStageSequence(recruitmentId);
    await assertSequenceFree(recruitmentId, sequence);
    const id = await repo.createStage(recruitmentId, { name: input.name, stage_type: input.stage_type, sequence }, input.manager_ids);
    await audit(actor, 'recruitment_stage', 'create', id, { name: input.name, recruitment_id: recruitmentId });
    recruitmentChanged();
    return findStageOr404(id);
  },

  /** Edits a stage's name, type, order or managers. */
  async updateStage(actor: Actor, id: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    const current = await findStageOr404(id);
    const input = recruitmentStageSchema.parse(body);
    await checkManagers(input.manager_ids);
    const sequence = input.sequence ?? current.sequence;
    await assertSequenceFree(current.recruitment_id, sequence, id);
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

  /** Removes a stage; refused while candidates are still in it. */
  async removeStage(actor: Actor, id: number) {
    accessService.require(actor.access, keys.edit);
    const stage = await findStageOr404(id);
    const { candidateCount } = await repo.stageUsage(id);
    if (candidateCount > 0) {
      throw AppError.conflict(`"${stage.name}" still has ${candidateCount} candidate${candidateCount === 1 ? '' : 's'} in it. Move them to another stage first.`);
    }
    await repo.removeStage(id);
    await audit(actor, 'recruitment_stage', 'delete', id, { name: stage.name });
    recruitmentChanged();
    return { id };
  },

  /** Drags the pipeline stages into a new order; the set of ids must be exactly the recruitment's current stages. */
  async reorderStages(actor: Actor, recruitmentId: number, body: unknown) {
    accessService.require(actor.access, keys.edit);
    await findOr404(recruitmentId);
    const { stage_ids } = recruitmentStageReorderSchema.parse(body);
    const existing = await repo.listStages(recruitmentId);
    const byId = new Map(existing.map((stage) => [stage.id, stage]));
    if (stage_ids.length !== existing.length || stage_ids.some((id) => !byId.has(id))) {
      throw AppError.conflict('The stage list has changed. Reload and try again.');
    }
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
