import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { recruitmentRepository } from '../../repositories/recruitment/recruitment.recruitment.repository.js';
import { candidateRepository } from '../../repositories/recruitment/recruitment.candidate.repository.js';
import { rejectionReasonRepository } from '../../repositories/recruitment/recruitment.config.repository.js';
import { pipelineRepository as repo } from '../../repositories/recruitment/recruitment.pipeline.repository.js';
import { moveCandidateSchema } from '../../validators/recruitment/recruitment.pipeline.validator.js';
import type { RecruitmentStage } from '../../types/recruitment/recruitment.types.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { audit, recruitmentChanged } from './recruitment.shared.js';

const keys = PERMISSION_KEYS.recruitmentPipeline;

const managed = (stage: { manager_ids: number[] }, employeeId: number | null) => employeeId !== null && stage.manager_ids.includes(employeeId);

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

/** Recruitment → Pipeline board: a recruitment's stages as columns and its candidates as cards, moved by dragging between them. "own" (a stage manager) sees and moves only within the stages they manage. */
export const pipelineService = {
  /** Open recruitments the viewer has a board for (picker above the board). */
  async recruitments(access: ResolvedAccess) {
    const ctx = accessService.require(access, keys.view);
    return repo.recruitmentsForViewer(ctx);
  },

  /** The board for one recruitment. */
  async board(access: ResolvedAccess, recruitmentId: number) {
    const ctx = accessService.require(access, keys.view);
    const recruitment = await findOr404(recruitmentId);
    const allStages = await recruitmentRepository.listStages(recruitmentId);
    const stages = ctx.scope === 'own' ? allStages.filter((stage) => managed(stage, ctx.employeeId)) : allStages;
    const candidates = await candidateRepository.forBoard(ctx, recruitmentId);
    return { recruitment, stages, candidates };
  },

  /**
   * Moves a candidate to another stage. Moving into "Hired" or "Cancelled" is a hiring decision, not a plain move, so it needs the separate
   * `approve` permission; "Cancelled" also needs a rejection reason (the same check the database itself enforces on `candidates`).
   * A candidate already in a Hired or Cancelled stage is done: nobody drags them out again (edit their status instead).
   */
  async moveCandidate(actor: Actor, candidateId: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    const input = moveCandidateSchema.parse(body);
    const candidate = await repo.candidateForMove(candidateId);
    if (!candidate) throw AppError.notFound('This candidate no longer exists. Reload the board to see the current ones.');
    const [currentStage, nextStage] = await Promise.all([stageOr404(candidate.stage_id), stageOr404(input.stage_id)]);
    if (nextStage.recruitment_id !== candidate.recruitment_id) throw invalid({ stage_id: "Choose a stage in this candidate's own recruitment." });
    if (nextStage.id === candidate.stage_id) throw AppError.conflict('This candidate is already in that stage.');
    if (currentStage.stage_type === 'hired' || currentStage.stage_type === 'cancelled') {
      throw AppError.conflict('This candidate\'s hiring process is already finished. Edit their status instead of moving them.');
    }
    if (ctx.scope === 'own' && (!managed(currentStage, ctx.employeeId) || !managed(nextStage, ctx.employeeId))) {
      throw AppError.forbidden("You don't manage one of these stages.");
    }
    const terminal = nextStage.stage_type === 'hired' || nextStage.stage_type === 'cancelled';
    if (terminal) accessService.require(actor.access, keys.approve);
    if (nextStage.stage_type === 'cancelled') {
      if (!input.rejection_reason_id) throw invalid({ rejection_reason_id: 'Choose why this candidate is being rejected.' });
      if (!(await rejectionReasonRepository.findById(input.rejection_reason_id))) {
        throw invalid({ rejection_reason_id: 'This rejection reason no longer exists. Choose another one.' });
      }
    }
    await repo.moveCandidate(candidateId, nextStage.id, actor.userId, {
      ...(nextStage.stage_type === 'hired' ? { status: 'hired', hired_at: new Date() } : {}),
      ...(nextStage.stage_type === 'cancelled' ? { status: 'rejected', rejection_reason_id: input.rejection_reason_id! } : {}),
      ...(!terminal && candidate.status === 'applied' ? { status: 'in_progress' } : {}),
    });
    await audit(actor, 'candidate', 'move_stage', candidateId, { stage_id: nextStage.id, stage_name: nextStage.name });
    recruitmentChanged();
    return candidateRepository.findById(candidateId);
  },
};
