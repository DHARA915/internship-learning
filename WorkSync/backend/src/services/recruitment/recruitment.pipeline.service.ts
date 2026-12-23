import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { recruitmentRepository } from '../../repositories/recruitment/recruitment.recruitment.repository.js';
import { candidateRepository } from '../../repositories/recruitment/recruitment.candidate.repository.js';
import { rejectionReasonRepository } from '../../repositories/recruitment/recruitment.config.repository.js';
import { pipelineRepository as repo } from '../../repositories/recruitment/recruitment.pipeline.repository.js';
import { moveCandidateSchema, rejectCandidateSchema } from '../../validators/recruitment/recruitment.pipeline.validator.js';
import type { RecruitmentStage } from '../../types/recruitment/recruitment.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { audit, recruitmentChanged } from './recruitment.shared.js';
import { withCan } from './recruitment.candidate.rules.js';
import { closeActions, mayClose, nextStageOf } from './recruitment.candidate.steps.js';

const keys = PERMISSION_KEYS.recruitmentPipeline;

const managed = (stage: { manager_ids: number[] }, employeeId: number | null) => employeeId !== null && stage.manager_ids.includes(employeeId);
/** A recruitment manager works every stage of their recruitment; a stage manager works only the stage they manage. */
const works = (stage: { manager_ids: number[] }, recruitment: { manager_ids: number[] }, employeeId: number | null) => managed(stage, employeeId) || managed(recruitment, employeeId);

async function findOr404(id: number) {
  const recruitment = await recruitmentRepository.findById(id);
  if (!recruitment) throw AppError.notFound('This recruitment no longer exists. Reload to see the current ones.');
  return recruitment;
}

async function stageOr404(id: number): Promise<RecruitmentStage> {
  const stage = await recruitmentRepository.findStageById(id);
  if (!stage) throw AppError.notFound('This stage no longer exists. Reload the board to see the current stages.');
  return stage;
}

/** Someone else moved (or finished) this candidate first: say where they are now so the person can reload and decide again. */
async function throwAlreadyMoved(currentStageId: number): Promise<never> {
  const stage = await recruitmentRepository.findStageById(currentStageId);
  throw AppError.conflict(`This candidate was already moved to "${stage?.name ?? 'another stage'}" by someone else. Reload to see where they are now.`);
}

const isActive = (candidate: { status: string }) => candidate.status === 'applied' || candidate.status === 'in_progress';
/** What closed a candidacy, for "already ... by someone else"; a candidate who is still active was only moved. */
const closedAs = (status: string) => (status === 'applied' || status === 'in_progress' ? 'moved' : status);

/** A rejection always says why, with a reason that still exists (the database refuses a rejected candidate without one). */
async function rejectionReasonOf(rejectionReasonId: number | undefined): Promise<number> {
  if (!rejectionReasonId) throw invalid({ rejection_reason_id: 'Choose why this candidate is being rejected.' });
  if (!(await rejectionReasonRepository.findById(rejectionReasonId))) {
    throw invalid({ rejection_reason_id: 'This rejection reason no longer exists. Choose another one.' });
  }
  return rejectionReasonId;
}

/** Recruitment → Pipeline board: a recruitment's stages as columns and its candidates as cards, moved by dragging between them. "own" (a stage manager) sees and moves only within the stages they manage. */
export const pipelineService = {
  /** Open recruitments the viewer has a board for (picker above the board). */
  async recruitments(access: ResolvedAccess) {
    const ctx = accessService.require(access, keys.view);
    return repo.recruitmentsForViewer(ctx);
  },

  /**
   * The active rejection reasons for the reject window. A stage manager rejects candidates but holds no Configuration access, so the list comes from the pipeline
   * (it needs the pipeline edit key) rather than from the Configuration screens.
   */
  async rejectionReasons(access: ResolvedAccess) {
    accessService.require(access, keys.edit);
    return rejectionReasonRepository.list({ active: 'true', order: 'asc' });
  },

  /**
   * The board for one recruitment: `stages` are the columns the viewer works (all of them for HR or a recruitment manager, only their own stages for a stage
   * manager), `all_stages` every stage of the pipeline (where a candidate can be handed on to), `candidates` the ones the viewer may see.
   */
  async board(access: ResolvedAccess, recruitmentId: number, userId: number | null = null) {
    const ctx = accessService.require(access, keys.view);
    const recruitment = await findOr404(recruitmentId);
    const allStages = await recruitmentRepository.listStages(recruitmentId);
    const stages = ctx.scope === 'own' ? allStages.filter((stage) => works(stage, recruitment, ctx.employeeId)) : allStages;
    const candidates = await candidateRepository.forBoard(ctx, recruitmentId);
    const views = candidates.map(withCan(access, userId)).map((candidate) => {
      const close = closeActions(access, ctx.employeeId, recruitment, allStages, candidate);
      return { ...candidate, can: { ...candidate.can, reject: close.reject, withdraw: close.withdraw }, reject_stage_id: close.reject_stage_id };
    });
    return { recruitment, stages, all_stages: allStages, candidates: views };
  },

  /**
   * The applicant withdrew: marks the candidacy Withdrawn. Who may is the pipeline's own scope rule, the same as for rejecting: with "own" scope the stage's manager
   * or a recruitment manager of the candidate's recruitment, with company-wide scope HR holding the `approve` key. Only an active candidate (Applied / In Progress);
   * their scheduled interviews are cancelled. They leave the board and stay in the Candidates list under Withdrawn.
   */
  async withdrawCandidate(actor: Actor, candidateId: number) {
    const ctx = accessService.require(actor.access, keys.edit);
    const candidate = await repo.candidateForMove(candidateId);
    if (!candidate) throw AppError.notFound('This candidate no longer exists. Reload to see the current ones.');
    if (candidate.status !== 'applied' && candidate.status !== 'in_progress') {
      throw AppError.conflict(`This candidacy is already ${candidate.status === 'withdrawn' ? 'withdrawn' : candidate.status}, so it can't be withdrawn.`);
    }
    const [currentStage, recruitment] = await Promise.all([stageOr404(candidate.stage_id), findOr404(candidate.recruitment_id)]);
    if (ctx.scope === 'own' && !works(currentStage, recruitment, ctx.employeeId)) throw AppError.forbidden("You don't manage this candidate's stage, so you can't withdraw them.");
    if (ctx.scope !== 'own') accessService.require(actor.access, keys.approve);
    if (!mayClose(actor.access, ctx.employeeId, recruitment, currentStage)) throw AppError.forbidden("You can't withdraw this candidate.");
    const result = await repo.withdrawCandidate(candidateId, { stage_id: candidate.stage_id, status: candidate.status });
    if (!result.withdrawn) throw AppError.conflict(`This candidate was already ${result.status === 'withdrawn' ? 'withdrawn' : result.status === 'rejected' ? 'rejected' : 'moved'} by someone else. Reload to see where they are now.`);
    await audit(actor, 'candidate', 'withdraw', candidateId, { stage_id: candidate.stage_id });
    recruitmentChanged();
    const done = await candidateRepository.findById(candidateId);
    return done && withCan(actor.access, actor.userId)(done);
  },

  /**
   * Rejects a candidate with a reason, from any stage that is not already final. A pipeline with a "Cancelled" stage moves them there, exactly like dropping them on
   * it. One without (the standard stage templates have none) marks them Rejected in the stage they are in: they leave the board and stay in the Candidates list
   * under Rejected. Who may is the same as for withdrawing.
   */
  async rejectCandidate(actor: Actor, candidateId: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    const input = rejectCandidateSchema.parse(body);
    const candidate = await repo.candidateForMove(candidateId);
    if (!candidate) throw AppError.notFound('This candidate no longer exists. Reload to see the current ones.');
    const cancelled = (await recruitmentRepository.listStages(candidate.recruitment_id)).find((stage) => stage.stage_type === 'cancelled');
    if (cancelled) return pipelineService.moveCandidate(actor, candidateId, { ...input, stage_id: cancelled.id });
    if (input.from_stage_id && input.from_stage_id !== candidate.stage_id) await throwAlreadyMoved(candidate.stage_id);
    if (!isActive(candidate)) throw AppError.conflict(`This candidate is already ${candidate.status}, so they can't be rejected.`);
    const [currentStage, recruitment] = await Promise.all([stageOr404(candidate.stage_id), findOr404(candidate.recruitment_id)]);
    if (ctx.scope === 'own' && !works(currentStage, recruitment, ctx.employeeId)) throw AppError.forbidden("You don't manage this candidate's stage, so you can't reject them.");
    if (ctx.scope !== 'own') accessService.require(actor.access, keys.approve);
    if (!mayClose(actor.access, ctx.employeeId, recruitment, currentStage)) throw AppError.forbidden("You can't reject this candidate.");
    const rejectionReasonId = await rejectionReasonOf(input.rejection_reason_id);
    const result = await repo.rejectCandidate(candidateId, rejectionReasonId, { stage_id: candidate.stage_id, status: candidate.status });
    if (!result.rejected) throw AppError.conflict(`This candidate was already ${closedAs(result.status)} by someone else. Reload to see where they are now.`);
    await audit(actor, 'candidate', 'reject', candidateId, { stage_id: candidate.stage_id, rejection_reason_id: rejectionReasonId });
    recruitmentChanged();
    const done = await candidateRepository.findById(candidateId);
    return done && withCan(actor.access, actor.userId)(done);
  },

  /**
   * Moves a candidate to another stage. With "all" scope (HR) moving into "Hired" or "Cancelled" is a hiring decision that needs the separate `approve` permission.
   * With "own" scope the person must work the candidate's current stage (stage manager) or its recruitment (recruitment manager): they may then hand the candidate
   * on to the NEXT stage only (one stage at a time, never skipping), reject them (into "Cancelled"), and hire only into a stage they work. "Cancelled" always needs a rejection reason (the database enforces it too).
   * A candidate already in a Hired or Cancelled stage is done: nobody moves them out again (edit their status instead). So is one rejected or withdrawn in an
   * ordinary stage: a board left open from before cannot move them on.
   */
  async moveCandidate(actor: Actor, candidateId: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    const input = moveCandidateSchema.parse(body);
    const candidate = await repo.candidateForMove(candidateId);
    if (!candidate) throw AppError.notFound('This candidate no longer exists. Reload the board to see the current ones.');
    if (input.from_stage_id && input.from_stage_id !== candidate.stage_id) await throwAlreadyMoved(candidate.stage_id);
    const [currentStage, nextStage, recruitment] = await Promise.all([stageOr404(candidate.stage_id), stageOr404(input.stage_id), findOr404(candidate.recruitment_id)]);
    if (nextStage.recruitment_id !== candidate.recruitment_id) throw invalid({ stage_id: "Choose a stage in this candidate's own recruitment." });
    if (nextStage.id === candidate.stage_id) throw AppError.conflict('This candidate is already in that stage.');
    if (currentStage.stage_type === 'hired' || currentStage.stage_type === 'cancelled') {
      throw AppError.conflict('This candidate\'s hiring process is already finished. Edit their status instead of moving them.');
    }
    if (!isActive(candidate)) throw AppError.conflict(`This candidate was already ${candidate.status}, so they can't be moved. Reload the board to see the current candidates.`);
    if (ctx.scope === 'own') {
      if (!works(currentStage, recruitment, ctx.employeeId)) throw AppError.forbidden("You don't manage this candidate's stage, so you can't move them.");
      // A stage manager hands a candidate on one stage at a time (the next one, never skipping) or rejects them; moving anywhere else is HR's.
      if (nextStage.stage_type !== 'cancelled') {
        const following = nextStageOf(await recruitmentRepository.listStages(candidate.recruitment_id), candidate);
        if (following?.id !== nextStage.id) {
          throw AppError.forbidden(`You can move a candidate only one stage at a time${following ? `, to "${following.name}"` : ''}. Ask HR to move them further.`);
        }
      }
      if (nextStage.stage_type === 'hired' && !works(nextStage, recruitment, ctx.employeeId)) throw AppError.forbidden("You don't manage the Hired stage, so you can't hire this candidate. Ask the recruitment's manager or HR.");
    }
    const terminal = nextStage.stage_type === 'hired' || nextStage.stage_type === 'cancelled';
    if (terminal && ctx.scope !== 'own') accessService.require(actor.access, keys.approve);
    const rejectionReasonId = nextStage.stage_type === 'cancelled' ? await rejectionReasonOf(input.rejection_reason_id) : null;
    const result = await repo.moveCandidate(candidateId, nextStage.id, actor.userId, { stage_id: candidate.stage_id, status: candidate.status }, {
      ...(nextStage.stage_type === 'hired' ? { status: 'hired', hired_at: new Date() } : {}),
      ...(rejectionReasonId ? { status: 'rejected', rejection_reason_id: rejectionReasonId } : {}),
      ...(!terminal && candidate.status === 'applied' ? { status: 'in_progress' } : {}),
    });
    if (!result.moved) await throwAlreadyMoved(result.stage_id);
    await audit(actor, 'candidate', 'move_stage', candidateId, { stage_id: nextStage.id, stage_name: nextStage.name });
    recruitmentChanged();
    const moved = await candidateRepository.findById(candidateId);
    return moved && withCan(actor.access, actor.userId)(moved);
  },
};
