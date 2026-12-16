import { db } from '../../config/database.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { InterviewRow } from '../../types/recruitment/recruitment.types.js';
import type { InterviewQuery } from '../../validators/recruitment/recruitment.interview.validator.js';

const COLUMNS = [
  'i.id', 'i.candidate_id', 'c.name as candidate_name', 'c.email as candidate_email', 'rec.title as recruitment_title',
  'i.scheduled_at', 'i.mode', 'i.location', 'i.status', 'i.rating', 'i.feedback', 'i.created_at',
  db.raw("coalesce((select array_agg(ip.employee_id order by ip.employee_id) from interview_panelists ip where ip.interview_id = i.id), '{}') as panelist_ids"),
  db.raw("(select string_agg(trim(e.first_name || ' ' || coalesce(e.last_name, '')), ', ' order by e.first_name) from interview_panelists ip join employees e on e.id = ip.employee_id where ip.interview_id = i.id) as panelist_names"),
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

export const interviewRepository = {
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

  async create(input: { candidate_id: number; scheduled_at: Date; mode: string; location: string | null; panelist_ids: number[] }, userId: number): Promise<number> {
    return db.transaction(async (trx) => {
      const [created] = await trx('interviews').insert({
        candidate_id: input.candidate_id, scheduled_at: input.scheduled_at, mode: input.mode, location: input.location, created_by: userId,
      }).returning('id');
      const id = created.id as number;
      await trx('interview_panelists').insert(input.panelist_ids.map((employee_id) => ({ interview_id: id, employee_id })));
      return id;
    });
  },

  /** HR's reschedule: the schedule, the panel and the status. The rating and feedback are the interviewers' and stay as they are. */
  async update(id: number, input: { scheduled_at: Date; mode: string; location: string | null; status: string; panelist_ids: number[] }): Promise<void> {
    await db.transaction(async (trx) => {
      await trx('interviews').where({ id }).update({
        scheduled_at: input.scheduled_at, mode: input.mode, location: input.location, status: input.status, updated_at: db.fn.now(),
      });
      await trx('interview_panelists').where({ interview_id: id }).delete();
      if (input.panelist_ids.length) await trx('interview_panelists').insert(input.panelist_ids.map((employee_id) => ({ interview_id: id, employee_id })));
    });
  },

  /** Whether this employee is on the interview's panel (the only people who give feedback). */
  async isPanelist(interviewId: number, employeeId: number): Promise<boolean> {
    return !!(await db('interview_panelists').where({ interview_id: interviewId, employee_id: employeeId }).first('interview_id'));
  },

  /** A panelist's feedback: outcome only, nothing about the schedule or panel. */
  async updateFeedback(id: number, input: { status: string; rating: number | null; feedback: string | null }): Promise<void> {
    await db('interviews').where({ id }).update({ status: input.status, rating: input.rating, feedback: input.feedback, updated_at: db.fn.now() });
  },

  async remove(id: number): Promise<void> {
    await db('interviews').where({ id }).delete();
  },
};
