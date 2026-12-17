import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { InterviewClash, InterviewRow } from '../../types/recruitment/recruitment.types.js';
import type { InterviewQuery } from '../../validators/recruitment/recruitment.interview.validator.js';

const COLUMNS = [
  'i.id', 'i.candidate_id', 'c.name as candidate_name', 'c.email as candidate_email', 'rec.title as recruitment_title',
  'i.scheduled_at', 'i.ends_at', 'i.mode', 'i.location', 'i.status', 'i.created_at',
  db.raw("coalesce((select array_agg(ip.employee_id order by ip.employee_id) from interview_panelists ip where ip.interview_id = i.id), '{}') as panelist_ids"),
  db.raw("(select string_agg(trim(e.first_name || ' ' || coalesce(e.last_name, '')), ', ' order by e.first_name) from interview_panelists ip join employees e on e.id = ip.employee_id where ip.interview_id = i.id) as panelist_names"),
  db.raw(`coalesce((select json_agg(json_build_object('employee_id', ip.employee_id, 'employee_name', trim(e.first_name || ' ' || coalesce(e.last_name, ''))) order by e.first_name, ip.employee_id)
    from interview_panelists ip join employees e on e.id = ip.employee_id where ip.interview_id = i.id), '[]'::json) as panelists`),
  db.raw(`coalesce((select json_agg(json_build_object('employee_id', f.employee_id, 'employee_name', trim(e.first_name || ' ' || coalesce(e.last_name, '')), 'rating', f.rating, 'feedback', f.feedback, 'updated_at', f.updated_at) order by e.first_name, f.employee_id)
    from interview_feedbacks f join employees e on e.id = f.employee_id where f.interview_id = i.id), '[]'::json) as feedbacks`),
];

function base() {
  return db('interviews as i')
    .join('candidates as c', 'c.id', 'i.candidate_id')
    .join('recruitments as rec', 'rec.id', 'c.recruitment_id')
    .select(...COLUMNS);
}

/** "own" scope: only interviews where the viewer is on the panel. */
function applyScope(query: ReturnType<typeof base>, ctx: ScopeCtx) {
  if (ctx.scope !== 'own') return query;
  return query.whereExists(db('interview_panelists as ip').whereRaw('ip.interview_id = i.id').andWhere('ip.employee_id', ctx.employeeId ?? -1));
}

/**
 * Scheduled interviews that overlap [start, end) and involve one of these panel members or this candidate. An interview that ends exactly when another
 * starts does not clash. Only `scheduled` ones count: a cancelled or completed interview no longer holds anyone's time.
 */
async function findClashes(conn: Knex | Knex.Transaction, input: { candidateId: number | null; panelistIds: number[]; start: Date; end: Date; excludeId?: number }): Promise<InterviewClash[]> {
  const overlapping = (query: Knex.QueryBuilder) => {
    query.where('i.status', 'scheduled').where('i.scheduled_at', '<', input.end).where('i.ends_at', '>', input.start);
    if (input.excludeId) query.whereNot('i.id', input.excludeId);
    return query;
  };
  type PanelistRow = Pick<InterviewClash, 'interview_id' | 'employee_id' | 'employee_name' | 'candidate_name' | 'scheduled_at' | 'ends_at'>;
  type CandidateRow = Pick<InterviewClash, 'interview_id' | 'candidate_name' | 'scheduled_at' | 'ends_at'>;
  const panelists: PanelistRow[] = input.panelistIds.length
    ? await overlapping(conn('interviews as i').join('interview_panelists as ip', 'ip.interview_id', 'i.id').join('employees as e', 'e.id', 'ip.employee_id')
      .join('candidates as c', 'c.id', 'i.candidate_id').whereIn('ip.employee_id', input.panelistIds))
      .select('i.id as interview_id', 'e.id as employee_id', db.raw("trim(e.first_name || ' ' || coalesce(e.last_name, '')) as employee_name"), 'c.name as candidate_name', 'i.scheduled_at', 'i.ends_at')
      .orderBy('i.scheduled_at') as unknown as PanelistRow[]
    : [];
  const candidate: CandidateRow[] = input.candidateId
    ? await overlapping(conn('interviews as i').join('candidates as c', 'c.id', 'i.candidate_id').where('i.candidate_id', input.candidateId))
      .select('i.id as interview_id', 'c.name as candidate_name', 'i.scheduled_at', 'i.ends_at').orderBy('i.scheduled_at') as unknown as CandidateRow[]
    : [];
  return [
    ...panelists.map((row) => ({ ...row, kind: 'panelist' as const })),
    ...candidate.map((row) => ({ ...row, kind: 'candidate' as const, employee_id: null, employee_name: null })),
  ];
}

/** Takes the panel members' (and candidate's) rows in a fixed order, so two schedulings for the same person run one after the other and cannot both pass the check. */
async function lockPeople(trx: Knex.Transaction, candidateId: number, panelistIds: number[]) {
  await trx('candidates').where({ id: candidateId }).forUpdate().select('id');
  await trx('employees').whereIn('id', [...panelistIds].sort((first, second) => first - second)).orderBy('id').forUpdate().select('id');
}

/** An interview becomes Completed once every member of its panel has rated it; until then it stays Scheduled. */
async function completeIfEveryoneGave(trx: Knex.Transaction, interviewId: number) {
  const [pending] = await trx('interview_panelists as ip').where('ip.interview_id', interviewId)
    .whereNotExists(trx('interview_feedbacks as f').whereRaw('f.interview_id = ip.interview_id and f.employee_id = ip.employee_id').whereNotNull('f.rating'))
    .count<{ count: string }[]>('ip.id as count');
  if (Number(pending?.count ?? 0) === 0) await trx('interviews').where({ id: interviewId, status: 'scheduled' }).update({ status: 'completed', updated_at: db.fn.now() });
}

export const interviewRepository = {
  findClashes: (input: { candidateId: number | null; panelistIds: number[]; start: Date; end: Date; excludeId?: number }) => findClashes(db, input),

  async list(ctx: ScopeCtx, filters: InterviewQuery): Promise<{ rows: InterviewRow[]; total: number }> {
    const query = applyScope(base(), ctx);
    if (filters.candidate_id) query.where('i.candidate_id', filters.candidate_id);
    if (filters.status) query.where('i.status', filters.status);
    const [counted, rows] = await Promise.all([
      db.count<{ count: string }[]>('* as count').from(query.clone().clearSelect().select('i.id').as('found')),
      query.clone().orderBy('i.scheduled_at', 'desc').orderBy('i.id', 'desc').limit(filters.per_page).offset((filters.page - 1) * filters.per_page),
    ]);
    return { rows: rows as unknown as InterviewRow[], total: Number(counted[0]?.count ?? 0) };
  },

  async findById(id: number, ctx?: ScopeCtx): Promise<InterviewRow | undefined> {
    const query = base().where('i.id', id);
    return (ctx ? applyScope(query, ctx) : query).first() as unknown as Promise<InterviewRow | undefined>;
  },

  /** The candidate's current recruitment/status, to refuse scheduling once the candidate is done. */
  async candidate(id: number): Promise<{ id: number; status: string } | undefined> {
    return db('candidates').where({ id }).first('id', 'status');
  },

  /** Saves the interview unless a panel member or the candidate is already busy then (checked after locking them, so the answer is still true when it is saved). */
  async create(input: { candidate_id: number; scheduled_at: Date; ends_at: Date; mode: string; location: string | null; panelist_ids: number[] }, userId: number): Promise<{ id: number } | { clashes: InterviewClash[] }> {
    return db.transaction(async (trx) => {
      await lockPeople(trx, input.candidate_id, input.panelist_ids);
      const clashes = await findClashes(trx, { candidateId: input.candidate_id, panelistIds: input.panelist_ids, start: input.scheduled_at, end: input.ends_at });
      if (clashes.length) return { clashes };
      const [created] = await trx('interviews').insert({
        candidate_id: input.candidate_id, scheduled_at: input.scheduled_at, ends_at: input.ends_at, mode: input.mode, location: input.location, created_by: userId,
      }).returning('id');
      const id = created.id as number;
      await trx('interview_panelists').insert(input.panelist_ids.map((employee_id) => ({ interview_id: id, employee_id })));
      return { id };
    });
  },

  /** HR's reschedule: the schedule and the panel (the interview stays Scheduled). The rating and feedback are the interviewers' and stay as they are. */
  async update(id: number, candidateId: number, input: { scheduled_at: Date; ends_at: Date; mode: string; location: string | null; panelist_ids: number[] }): Promise<{ clashes: InterviewClash[] } | null> {
    return db.transaction(async (trx) => {
      await lockPeople(trx, candidateId, input.panelist_ids);
      const clashes = await findClashes(trx, { candidateId, panelistIds: input.panelist_ids, start: input.scheduled_at, end: input.ends_at, excludeId: id });
      if (clashes.length) return { clashes };
      await trx('interviews').where({ id }).update({
        scheduled_at: input.scheduled_at, ends_at: input.ends_at, mode: input.mode, location: input.location, updated_at: db.fn.now(),
      });
      await trx('interview_panelists').where({ interview_id: id }).delete();
      if (input.panelist_ids.length) await trx('interview_panelists').insert(input.panelist_ids.map((employee_id) => ({ interview_id: id, employee_id })));
      // A panel member leaving who was the only one still to rate can leave the rest all done.
      if (await trx('interview_feedbacks').where({ interview_id: id }).first('id')) await completeIfEveryoneGave(trx, id);
      return null;
    });
  },

  /** Whether this employee is on the interview's panel (the only people who give feedback). */
  async isPanelist(interviewId: number, employeeId: number): Promise<boolean> {
    return !!(await db('interview_panelists').where({ interview_id: interviewId, employee_id: employeeId }).first('interview_id'));
  },

  /** One panel member's own rating and feedback (a second save replaces their first). The last member to rate completes the interview. */
  async saveFeedback(id: number, employeeId: number, input: { rating: number; feedback: string | null }): Promise<void> {
    await db.transaction(async (trx) => {
      await trx('interviews').where({ id }).forUpdate().first('id');
      await trx('interview_feedbacks').insert({ interview_id: id, employee_id: employeeId, rating: input.rating, feedback: input.feedback })
        .onConflict(['interview_id', 'employee_id']).merge({ rating: input.rating, feedback: input.feedback, updated_at: db.fn.now() });
      await completeIfEveryoneGave(trx, id);
    });
  },

  /** Cancels a Scheduled interview (it then holds nobody's time). Returns false when it was no longer Scheduled, so two people cancelling or a late feedback cannot clash. */
  async cancel(id: number): Promise<boolean> {
    return (await db('interviews').where({ id, status: 'scheduled' }).update({ status: 'cancelled', updated_at: db.fn.now() })) > 0;
  },

  async remove(id: number): Promise<void> {
    await db('interviews').where({ id }).delete();
  },
};
