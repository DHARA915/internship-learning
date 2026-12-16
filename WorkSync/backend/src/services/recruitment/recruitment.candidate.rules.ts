import { PERMISSION_KEYS } from '../../permissions/index.js';
import { accessService } from '../access/access.service.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { Candidate, CandidateView } from '../../types/recruitment/recruitment.types.js';

/**
 * Who may change a candidate's details. A careers-page application is the applicant's own data: nobody edits it (HR still moves, rejects, notes and files
 * the candidate). A candidate HR added by hand is edited only by the account that added it (the Super Admin, who holds everything, may edit any).
 */
export function mayEditCandidate(access: ResolvedAccess, candidate: Pick<Candidate, 'applied_via' | 'created_by'>, userId: number | null) {
  if (!accessService.can(access, PERMISSION_KEYS.candidate.edit)) return false;
  if (candidate.applied_via !== 'manual') return false;
  return access.all || (userId !== null && candidate.created_by === userId);
}

/** Why a candidate's details cannot be edited, in plain words, for the 403. */
export const readOnlyReason = (candidate: Pick<Candidate, 'applied_via' | 'name'>) => (candidate.applied_via === 'public'
  ? `${candidate.name} applied through the careers page, so their details are their own and can't be edited. You can still move them through the pipeline, add notes and keep them in a skill zone.`
  : `${candidate.name} was added by another HR account, so only that account can edit their details. You can still move them through the pipeline, add notes and keep them in a skill zone.`);

export const withCan = (access: ResolvedAccess, userId: number | null) => (candidate: Candidate): CandidateView => ({ ...candidate, can: { edit: mayEditCandidate(access, candidate, userId), move_next: false, reject: false, withdraw: false }, next_stage: null, reject_stage_id: null });
