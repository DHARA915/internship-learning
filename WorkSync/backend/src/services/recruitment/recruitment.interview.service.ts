import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { accessService } from '../access/access.service.js';
import { interviewRepository as repo } from '../../repositories/recruitment/recruitment.interview.repository.js';
import { recruitmentRepository } from '../../repositories/recruitment/recruitment.recruitment.repository.js';
import {
  interviewAvailabilityQuerySchema, interviewCreateSchema, interviewFeedbackSchema, interviewUpdateSchema, type InterviewQuery,
} from '../../validators/recruitment/recruitment.interview.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { Interview, InterviewClash, InterviewRow } from '../../types/recruitment/recruitment.types.js';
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

/**
 * What the viewer may do with a row. Reschedule and cancel: HR with company-wide edit. Feedback: only someone on the interview's panel (an HR executive who is
 * not on it only reads the feedback). Delete: the delete key.
 */
const withCan = (access: ResolvedAccess) => (interview: InterviewRow): Interview => {
  const seeAll = accessService.scopeOf(access, keys.view) === 'all';
  const mine = interview.feedbacks.find((entry) => entry.employee_id === access.employeeId);
  return {
    ...interview,
    // Each panel member writes on their own: a member sees only their own feedback, HR (company-wide) sees everyone's.
    feedbacks: seeAll ? interview.feedbacks : interview.feedbacks.filter((entry) => entry.employee_id === access.employeeId),
    feedback_count: interview.feedbacks.length,
    my_feedback: mine ? { rating: mine.rating, feedback: mine.feedback } : null,
    can: {
      edit: accessService.scopeOf(access, keys.edit) === 'all' && interview.status === 'scheduled',
      cancel: accessService.scopeOf(access, keys.edit) === 'all' && interview.status === 'scheduled',
      feedback: accessService.can(access, keys.edit) && interview.status !== 'cancelled' && access.employeeId !== null && interview.panelist_ids.includes(access.employeeId),
      delete: accessService.can(access, keys.delete),
      see_all_feedback: seeAll,
    },
  };
};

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

const TIME_FORMAT: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hour12: false };
const DAY_FORMAT: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' };
const timeRange = (clash: InterviewClash) => `${clash.scheduled_at.toLocaleTimeString('en-GB', TIME_FORMAT)} to ${clash.ends_at.toLocaleTimeString('en-GB', TIME_FORMAT)} on ${clash.scheduled_at.toLocaleDateString('en-GB', DAY_FORMAT)}`;

/** Turns the clashes found into the messages shown under the panel and the time fields: who is busy, with whom, and when. */
function clashErrors(clashes: InterviewClash[]): Record<string, string> {
  const errors: Record<string, string> = {};
  const busyPanel = new Map<number, InterviewClash>();
  for (const clash of clashes) if (clash.kind === 'panelist' && clash.employee_id !== null && !busyPanel.has(clash.employee_id)) busyPanel.set(clash.employee_id, clash);
  if (busyPanel.size) {
    errors.panelist_ids = [...busyPanel.values()].map((clash) => `${clash.employee_name} already has an interview with ${clash.candidate_name} from ${timeRange(clash)}.`).join(' ')
      + ' Choose another time or another panel member.';
  }
  const candidateClash = clashes.find((clash) => clash.kind === 'candidate');
  if (candidateClash) errors.scheduled_time = `${candidateClash.candidate_name} already has an interview from ${timeRange(candidateClash)}. Choose a different time.`;
  return errors;
}

/**
 * Recruitment → Interviews: a scheduled interview for a candidate, with a panel of employees who take it. "own" (any employee on the panel) sees only
 * their own interviews. Scheduling, rescheduling, the panel and deleting are HR's (`keys.create/edit/delete`, scope "all"); the rating, the feedback and marking
 * it completed are the panel's alone (`giveFeedback`): HR reads them and cannot write them, an interview's outcome being the interviewer's own word.
 */
export const interviewService = {
  /** Lists interviews, scoped to the panel the viewer is on when their view scope is "own". */
  async list(access: ResolvedAccess, query: InterviewQuery) {
    const ctx = accessService.require(access, keys.view);
    const { rows, total } = await repo.list(ctx, query);
    return { data: rows.map(withCan(access)), total, page: query.page, per_page: query.per_page };
  },

  /** One interview, within the viewer's scope. */
  async get(access: ResolvedAccess, id: number) {
    const ctx = accessService.require(access, keys.view);
    return withCan(access)(await findOr404(ctx, id));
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
    const saved = await repo.create({ ...input, scheduled_at: new Date(input.scheduled_at), ends_at: new Date(input.ends_at) }, actor.userId);
    if ('clashes' in saved) throw invalid(clashErrors(saved.clashes));
    const { id } = saved;
    await audit(actor, 'interview', 'create', id, { candidate_id: input.candidate_id, scheduled_at: input.scheduled_at, ends_at: input.ends_at });
    recruitmentChanged();
    return withCan(actor.access)(await findOr404(undefined, id));
  },

  /** HR reschedules an interview or changes its panel. Not its status: it completes itself when the whole panel has given feedback (`giveFeedback`), and is cancelled by `cancel`. */
  async update(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    if (ctx.scope !== 'all') throw AppError.forbidden("Only HR reschedules an interview. As a panel member you can give your feedback instead.");
    const before = await findOr404(ctx, id);
    if (before.status === 'cancelled') throw AppError.conflict('This interview was already cancelled. Schedule a new one instead.');
    if (before.status === 'completed') throw AppError.conflict('This interview has already taken place, so it can\'t be rescheduled. Schedule a new one instead.');
    const input = interviewUpdateSchema.parse(body);
    checkScheduledAt(input.scheduled_at, before.scheduled_at);
    await checkPanelists(input.panelist_ids);
    const removedWhoRated = before.feedbacks.filter((entry) => !input.panelist_ids.includes(entry.employee_id));
    if (removedWhoRated.length) {
      throw invalid({ panelist_ids: `${removedWhoRated.map((entry) => entry.employee_name).join(', ')} already gave feedback on this interview, so can't be taken off the panel.` });
    }
    const clash = await repo.update(id, before.candidate_id, { ...input, scheduled_at: new Date(input.scheduled_at), ends_at: new Date(input.ends_at) });
    if (clash) throw invalid(clashErrors(clash.clashes));
    await audit(actor, 'interview', 'update', id, { candidate_id: before.candidate_id, scheduled_at: input.scheduled_at, ends_at: input.ends_at });
    recruitmentChanged();
    return withCan(actor.access)(await findOr404(ctx, id));
  },

  /** HR cancels a Scheduled interview. One already completed or cancelled is refused with what to do instead. */
  async cancel(actor: Actor, id: number) {
    const ctx = accessService.require(actor.access, keys.edit);
    if (ctx.scope !== 'all') throw AppError.forbidden('Only HR cancels an interview. As a panel member you can give your feedback instead.');
    const before = await findOr404(ctx, id);
    if (before.status === 'cancelled') throw AppError.conflict('This interview was already cancelled. Schedule a new one instead.');
    if (before.status === 'completed') throw AppError.conflict("This interview has already taken place (every interviewer gave feedback), so it can't be cancelled.");
    if (!(await repo.cancel(id))) throw AppError.conflict('This interview just changed (it was completed or cancelled by someone else). Reload and check it.');
    await audit(actor, 'interview', 'cancel', id, { candidate_id: before.candidate_id });
    recruitmentChanged();
    return withCan(actor.access)(await findOr404(ctx, id));
  },

  /** A panel member records the outcome of the interview they take: status, rating and feedback only, nothing about the schedule or panel. Nobody else can. */
  async giveFeedback(actor: Actor, id: number, body: unknown) {
    const ctx = accessService.require(actor.access, keys.edit);
    const before = await findOr404(ctx, id);
    if (actor.access.employeeId === null || !(await repo.isPanelist(id, actor.access.employeeId))) {
      throw AppError.forbidden('Only the interviewers on this interview can give feedback. You can read the feedback they leave.');
    }
    if (before.status === 'cancelled') throw AppError.conflict('This interview was cancelled, so there is nothing to give feedback on.');
    const input = interviewFeedbackSchema.parse(body);
    await repo.saveFeedback(id, actor.access.employeeId, input);
    await audit(actor, 'interview', 'feedback', id, { candidate_id: before.candidate_id, rating: input.rating });
    recruitmentChanged();
    return withCan(actor.access)(await findOr404(ctx, id));
  },

  /** Who among the chosen panel (and the candidate) already has a scheduled interview in this time: the form shows it before saving. */
  async availability(access: ResolvedAccess, query: unknown) {
    accessService.require(access, keys.create);
    const input = interviewAvailabilityQuerySchema.parse(query);
    const start = new Date(input.scheduled_at);
    const end = new Date(input.ends_at);
    if (end <= start) return { busy: [] };
    const clashes = await repo.findClashes({ candidateId: input.candidate_id ?? null, panelistIds: input.panelist_ids, start, end, excludeId: input.exclude_id });
    return {
      busy: clashes.map((clash) => ({
        kind: clash.kind, employee_id: clash.employee_id, employee_name: clash.employee_name, candidate_name: clash.candidate_name,
        scheduled_at: clash.scheduled_at, ends_at: clash.ends_at,
      })),
    };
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
