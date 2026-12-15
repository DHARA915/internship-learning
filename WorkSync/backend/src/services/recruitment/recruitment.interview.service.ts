import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { interviewRepository as repo } from '../../repositories/recruitment/recruitment.interview.repository.js';
import { recruitmentRepository } from '../../repositories/recruitment/recruitment.recruitment.repository.js';
import {
  interviewCreateSchema, interviewFeedbackSchema, interviewUpdateSchema, type InterviewQuery,
} from '../../validators/recruitment/recruitment.interview.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import { invalid, type Actor } from '../shared/service.helpers.js';
import { audit, recruitmentChanged } from './recruitment.shared.js';

const keys = PERMISSION_KEYS.interview;
const NOT_FOUND = 'This interview no longer exists. Reload the list to see the current ones.';
const DONE_CANDIDATE = "This candidate's hiring process is already finished, so no more interviews can be scheduled for them.";

async function findOr404(ctx: Parameters<typeof repo.findById>[1], id: number) {
  const interview = await repo.findById(id, ctx);
  if (!interview) throw AppError.notFound(NOT_FOUND);
  return interview;
}

/** The chosen panel must all be active employees; anyone can be asked to interview a candidate, so no extra permission is needed. */
async function checkPanelists(panelistIds: number[]) {
  const found = await recruitmentRepository.employeesExist(panelistIds);
  const missing = panelistIds.filter((employeeId) => !found.has(employeeId));
  if (missing.length) throw invalid({ panelist_ids: 'One of the chosen employees no longer exists or is inactive. Reload and choose again.' });
}

/** A newly chosen time can never be in the past; a time already on the interview is left alone until someone picks a different one. */
function checkScheduledAt(scheduledAt: string, previous?: string) {
  const chosen = new Date(scheduledAt);
  if (previous && chosen.getTime() === new Date(previous).getTime()) return;
  if (chosen.getTime() < Date.now()) throw invalid({ scheduled_at: 'Choose a date and time that has not already passed.' });
}

/**
 * Recruitment → Interviews: a scheduled interview for a candidate, with a panel of employees who take it. "own" (any employee on the panel) sees only
 * their own interviews and may only record the outcome (status, rating, feedback); scheduling, the panel and deleting are HR only (`keys.create/edit/delete`, scope "all").
 */
export const interviewService = {
  /** Lists interviews, scoped to the panel the viewer is on when their view scope is "own". */
  async list(access: ResolvedAccess, query: InterviewQuery) {
    const ctx = accessService.require(access, keys.view);
    const { rows, total } = await repo.list(ctx, query);
    return { data: rows, total, page: query.page, per_page: query.per_page };
  },

  /** One interview, within the viewer's scope. */
  async get(access: ResolvedAccess, id: number) {
    const ctx = accessService.require(access, keys.view);
    return findOr404(ctx, id);
  },

  /** Schedules an interview for a candidate who has not already finished the hiring process. */
  async create(actor: Actor, body: unknown) {
    accessService.require(actor.access, keys.create);
    const input = interviewCreateSchema.parse(body);
    const candidate = await repo.candidate(input.candidate_id);
    if (!candidate) throw invalid({ candidate_id: 'This candidate no longer exists. Reload and try again.' });
    if (['hired', 'rejected', 'withdrawn'].includes(candidate.status)) throw AppError.conflict(DONE_CANDIDATE);
    checkScheduledAt(input.scheduled_at);
    await checkPanelists(input.panelist_ids);
    const id = await repo.create({ ...input, scheduled_at: new Date(input.scheduled_at) }, actor.userId);
    await audit(actor, 'interview', 'create', id, { candidate_id: input.candidate_id, scheduled_at: input.scheduled_at });
    recruitmentChanged();
    return findOr404(undefined, id);
  },

  /** HR reschedules, changes the panel, or records the outcome, of an interview that has not already been cancelled. */
  async update(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    if (ctx.scope === 'own') return this.giveFeedback(actor, id, body);
    const before = await findOr404(ctx, id);
    if (before.status === 'cancelled') throw AppError.conflict('This interview was already cancelled. Schedule a new one instead.');
    const input = interviewUpdateSchema.parse(body);
    checkScheduledAt(input.scheduled_at, before.scheduled_at);
    await checkPanelists(input.panelist_ids);
    await repo.update(id, { ...input, scheduled_at: new Date(input.scheduled_at) });
    await audit(actor, 'interview', 'update', id, { candidate_id: before.candidate_id, status: input.status });
    recruitmentChanged();
    return findOr404(ctx, id);
  },

  /** A panelist records the outcome of their own interview: status, rating and feedback only, nothing about the schedule or panel. */
  async giveFeedback(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    const before = await findOr404(ctx, id);
    if (before.status === 'cancelled') throw AppError.conflict('This interview was cancelled, so there is nothing to give feedback on.');
    const input = interviewFeedbackSchema.parse(body);
    await repo.updateFeedback(id, input);
    await audit(actor, 'interview', 'feedback', id, { candidate_id: before.candidate_id, status: input.status });
    recruitmentChanged();
    return findOr404(ctx, id);
  },

  /** Deletes an interview. */
  async remove(actor: Actor, id: number) {
    const ctx = accessService.require(actor.access, keys.delete);
    const interview = await findOr404(ctx, id);
    await repo.remove(id);
    await audit(actor, 'interview', 'delete', id, { candidate_id: interview.candidate_id });
    recruitmentChanged();
    return { id };
  },
};
