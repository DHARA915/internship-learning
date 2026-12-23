import { PERMISSION_KEYS } from '../../permissions/index.js';
import { accessService } from '../access/access.service.js';
import { recruitmentRepository } from '../../repositories/recruitment/recruitment.recruitment.repository.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { CandidateView, Recruitment, RecruitmentStage } from '../../types/recruitment/recruitment.types.js';

const pipeline = PERMISSION_KEYS.recruitmentPipeline;
const finished = (stage: Pick<RecruitmentStage, 'stage_type'>) => stage.stage_type === 'hired' || stage.stage_type === 'cancelled';
const worked = (stage: { manager_ids: number[] }, employeeId: number | null) => employeeId !== null && stage.manager_ids.includes(employeeId);

/**
 * The stage "Move to next step" would send a candidate to: the next stage by order in the same recruitment, skipping "Cancelled" (that is a rejection, which has its
 * own reject action). Null when the candidate is already done or this is the last stage. This is the same rule the pipeline enforces when the move is made.
 */
export function nextStageOf(stages: RecruitmentStage[], candidate: Pick<CandidateView, 'stage_id'>) {
  const ordered = [...stages].sort((first, second) => first.sequence - second.sequence);
  const index = ordered.findIndex((stage) => stage.id === candidate.stage_id);
  if (index < 0 || finished(ordered[index]!)) return null;
  return ordered.slice(index + 1).find((stage) => stage.stage_type !== 'cancelled') ?? null;
}

/** Whether this viewer may move the candidate to that next stage (the pipeline's own scope rules, so the button never offers what the server would refuse). */
export function mayMoveNext(access: ResolvedAccess, employeeId: number | null, recruitment: Pick<Recruitment, 'manager_ids'>, current: RecruitmentStage | undefined, next: RecruitmentStage) {
  const scope = accessService.scopeOf(access, pipeline.edit);
  if (!scope || !current) return false;
  const works = (stage: { manager_ids: number[] }) => worked(stage, employeeId) || worked(recruitment, employeeId);
  if (scope === 'own') return works(current) && (next.stage_type !== 'hired' || works(next));
  return next.stage_type !== 'hired' || accessService.can(access, pipeline.approve);
}

/**
 * Whether this viewer may close a candidacy (reject or withdraw): the pipeline's own rule. With "own" scope the person must work the candidate's current stage (the
 * stage's manager) or its recruitment (a recruitment manager); with company-wide scope (HR) it is a decision that needs the `approve` key, like hiring.
 */
export function mayClose(access: ResolvedAccess, employeeId: number | null, recruitment: Pick<Recruitment, 'manager_ids'>, current: RecruitmentStage | undefined) {
  const scope = accessService.scopeOf(access, pipeline.edit);
  if (!scope || !current || finished(current)) return false;
  if (scope === 'own') return worked(current, employeeId) || worked(recruitment, employeeId);
  return accessService.can(access, pipeline.approve);
}

/**
 * What closing the candidacy offers this viewer for an active candidate, whatever stage they are in: Reject and Withdraw. `reject_stage_id` is the pipeline's "Cancelled"
 * stage a rejection moves them into; null when it has none, and then they are rejected where they are.
 */
export function closeActions(access: ResolvedAccess, employeeId: number | null, recruitment: Pick<Recruitment, 'manager_ids'>, stages: RecruitmentStage[], candidate: Pick<CandidateView, 'stage_id' | 'status'>) {
  const current = stages.find((stage) => stage.id === candidate.stage_id);
  const allowed = (candidate.status === 'applied' || candidate.status === 'in_progress') && mayClose(access, employeeId, recruitment, current);
  const cancelled = stages.find((stage) => stage.stage_type === 'cancelled');
  return { reject: allowed, withdraw: allowed, reject_stage_id: allowed && cancelled ? cancelled.id : null };
}

/** Adds each candidate's next stage and whether the viewer may move them there; one stage lookup per distinct recruitment on the page. */
export async function withNextSteps(access: ResolvedAccess, employeeId: number | null, candidates: CandidateView[]): Promise<CandidateView[]> {
  if (!accessService.can(access, pipeline.edit)) return candidates;
  const ids = [...new Set(candidates.map((candidate) => candidate.recruitment_id))];
  const loaded = await Promise.all(ids.map(async (id) => [id, { recruitment: await recruitmentRepository.findById(id), stages: await recruitmentRepository.listStages(id) }] as const));
  const byRecruitment = new Map(loaded);
  return candidates.map((candidate) => {
    const found = byRecruitment.get(candidate.recruitment_id);
    if (!found?.recruitment || (candidate.status !== 'applied' && candidate.status !== 'in_progress')) return candidate;
    const close = closeActions(access, employeeId, found.recruitment, found.stages, candidate);
    const withClose = { ...candidate, can: { ...candidate.can, reject: close.reject, withdraw: close.withdraw }, reject_stage_id: close.reject_stage_id };
    const next = nextStageOf(found.stages, candidate);
    if (!next) return withClose;
    const current = found.stages.find((stage) => stage.id === candidate.stage_id);
    return { ...withClose, next_stage: { id: next.id, name: next.name, stage_type: next.stage_type }, can: { ...withClose.can, move_next: mayMoveNext(access, employeeId, found.recruitment, current, next) } };
  });
}
