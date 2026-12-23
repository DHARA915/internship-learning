import { db } from '../../config/database.js';
import { escapeLike } from '../../utils/sqlText.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { Candidate, CandidateNote, CandidateSkillZone } from '../../types/recruitment/recruitment.types.js';
import type { CandidateQuery } from '../../validators/recruitment/recruitment.candidate.validator.js';

const COLUMNS = [
  'c.id', 'c.recruitment_id', 'rec.title as recruitment_title', 'j.title as open_job_title',
  'c.stage_id', 's.name as stage_name', 'c.name', 'c.email', 'c.phone',
  'c.source_id', 'src.name as source_name', 'c.resume_url', 'c.cover_note',
  'c.gender', 'c.dob', 'c.portfolio_url', 'c.address', 'c.city', 'c.state', 'c.country', 'c.zip',
  'c.referred_by', db.raw("coalesce(ref.first_name || ' ' || ref.last_name, null) as referred_by_name"),
  'c.status', 'c.rejection_reason_id', 'rr.name as rejection_reason_name', 'c.hired_at', 'c.created_at',
  'c.applied_via', 'c.referral_name', 'c.created_by',
];

function base() {
  return db('candidates as c')
    .join('recruitments as rec', 'rec.id', 'c.recruitment_id')
    .join('open_jobs as j', 'j.id', 'rec.open_job_id')
    .join('recruitment_stages as s', 's.id', 'c.stage_id')
    .leftJoin('recruitment_sources as src', 'src.id', 'c.source_id')
    .leftJoin('rejection_reasons as rr', 'rr.id', 'c.rejection_reason_id')
    .leftJoin('employees as ref', 'ref.id', 'c.referred_by')
    .select(...COLUMNS);
}

/**
 * "own" scope: candidates currently in a stage the viewer manages, or anywhere in a recruitment the viewer manages (a recruitment manager works every stage of it).
 * A candidate the viewer's stage rejected stays in their Rejected list too: rejecting moves them into the "Cancelled" stage, which the stage manager does not manage,
 * so they are found by the stage they were rejected from (the one before "Cancelled" in their stage history). Rejected in a pipeline without a "Cancelled" stage,
 * they are still in the stage that rejected them, and the first condition finds them.
 */
function applyScope(query: ReturnType<typeof base>, ctx: ScopeCtx) {
  if (ctx.scope !== 'own') return query;
  const employeeId = ctx.employeeId ?? -1;
  return query.where((builder) => builder
    .whereExists(db('stage_managers as sm').whereRaw('sm.stage_id = c.stage_id').andWhere('sm.employee_id', employeeId))
    .orWhereExists(db('recruitment_managers as rm').whereRaw('rm.recruitment_id = c.recruitment_id').andWhere('rm.employee_id', employeeId))
    .orWhere((rejected) => rejected.where('c.status', 'rejected').where('s.stage_type', 'cancelled').whereExists(db('stage_managers as sm').andWhere('sm.employee_id', employeeId).whereRaw(
      `sm.stage_id = (select h.stage_id from candidate_stage_history h where h.candidate_id = c.id and h.stage_id <> c.stage_id order by h.moved_at desc, h.id desc limit 1)`))));
}

export const candidateRepository = {
  async list(ctx: ScopeCtx, filters: CandidateQuery): Promise<{ rows: Candidate[]; total: number }> {
    const query = applyScope(base(), ctx);
    if (filters.search) {
      const like = escapeLike(filters.search);
      query.where((builder) => builder.whereILike('c.name', like).orWhereILike('c.email', like));
    }
    if (filters.recruitment_id) query.where('c.recruitment_id', filters.recruitment_id);
    if (filters.status) query.where('c.status', filters.status);
    if (filters.source_id) query.where('c.source_id', filters.source_id);
    if (filters.applied_via) query.where('c.applied_via', filters.applied_via);
    if (filters.active) query.whereIn('c.status', ['applied', 'in_progress']);
    const [counted, rows] = await Promise.all([
      db.count<{ count: string }[]>('* as count').from(query.clone().clearSelect().select('c.id').as('found')),
      query.clone().orderBy('c.created_at', 'desc').orderBy('c.id', 'desc').limit(filters.per_page).offset((filters.page - 1) * filters.per_page),
    ]);
    return { rows: rows as unknown as Candidate[], total: Number(counted[0]?.count ?? 0) };
  },

  /** The recruitments and sources the viewer's own candidates belong to: what the Candidates filter offers (a reporting manager has no Configuration or Recruitments access to read them from). */
  async filterOptions(ctx: ScopeCtx): Promise<{ recruitments: { id: number; title: string }[]; sources: { id: number; name: string }[] }> {
    const [recruitments, sources] = await Promise.all([
      applyScope(base(), ctx).clearSelect().distinct('c.recruitment_id as id', 'rec.title as title').orderBy('title'),
      applyScope(base(), ctx).clearSelect().whereNotNull('c.source_id').distinct('c.source_id as id', 'src.name as name').orderBy('name'),
    ]);
    return { recruitments: recruitments as { id: number; title: string }[], sources: sources as { id: number; name: string }[] };
  },

  async findById(id: number, ctx?: ScopeCtx): Promise<Candidate | undefined> {
    const query = base().where('c.id', id);
    return (ctx ? applyScope(query, ctx) : query).first() as unknown as Promise<Candidate | undefined>;
  },

  /**
   * Every candidate of one recruitment, unpaginated, for the Pipeline board (scoped the same way as the list) — except a candidate
   * whose status was changed by editing directly, with no stage to match it (Withdrawn, or Rejected outside a "cancelled" stage):
   * they are done, so the board (a count and cards per stage) no longer carries them; they still show in the Candidates list.
   */
  async forBoard(ctx: ScopeCtx, recruitmentId: number): Promise<Candidate[]> {
    return applyScope(base(), ctx).where('c.recruitment_id', recruitmentId)
      .where('c.status', '!=', 'withdrawn')
      .andWhere((builder) => builder.where('c.status', '!=', 'rejected').orWhere('s.stage_type', 'cancelled'))
      .andWhere((builder) => builder.where('c.status', '!=', 'hired').orWhere('s.stage_type', 'hired'))
      .orderBy('c.created_at', 'asc') as unknown as Promise<Candidate[]>;
  },

  async recruitment(id: number): Promise<{ id: number; status: string; open_job_is_published: boolean; start_date: string | null; open_job_closing_date: string | null } | undefined> {
    return db('recruitments as r').join('open_jobs as j', 'j.id', 'r.open_job_id').where('r.id', id)
      .first('r.id', 'r.status', 'j.is_published as open_job_is_published', 'r.start_date', 'j.closing_date as open_job_closing_date');
  },

  /** The recruitment's current initial stage (where every new candidate starts). */
  async initialStage(recruitmentId: number): Promise<{ id: number } | undefined> {
    return db('recruitment_stages').where({ recruitment_id: recruitmentId, stage_type: 'initial' }).first('id');
  },

  async emailTaken(recruitmentId: number, email: string, exceptId?: number): Promise<boolean> {
    const query = db('candidates').whereRaw('lower(email) = lower(?)', [email]).andWhere('recruitment_id', recruitmentId);
    if (exceptId) query.whereNot('id', exceptId);
    return !!(await query.first('id'));
  },

  async create(input: {
    recruitment_id: number; stage_id: number; name: string; email: string; phone: string; source_id: number | null; resume_url: string; cover_note: string | null;
    gender: string; dob: string; portfolio_url: string | null; address: string; city: string; state: string; country: string; zip: string; referred_by: number | null;
    applied_via: 'public' | 'manual'; referral_name: string | null;
  }, userId: number | null): Promise<number> {
    return db.transaction(async (trx) => {
      const [created] = await trx('candidates').insert({ ...input, created_by: userId }).returning('id');
      const id = created.id as number;
      await trx('candidate_stage_history').insert({ candidate_id: id, stage_id: input.stage_id, moved_by: userId });
      return id;
    });
  },

  async update(id: number, input: {
    name: string; email: string; phone: string; source_id: number | null; cover_note: string | null; status: string; rejection_reason_id: number | null; hired_at?: Date | null;
    gender: string; dob: string; portfolio_url: string | null; address: string; city: string; state: string; country: string; zip: string; referred_by: number | null;
  }, resumeUrl: string | null): Promise<void> {
    await db('candidates').where({ id }).update({
      ...input, ...(resumeUrl ? { resume_url: resumeUrl } : {}), updated_at: db.fn.now(),
    });
  },

  async remove(id: number): Promise<void> {
    await db('candidates').where({ id }).delete();
  },

  /** What deleting this candidate would remove along with it: its internal notes and skill-zone entries (both cascade away). */
  async usage(id: number): Promise<{ noteCount: number; notes: { description: string }[]; skillZones: { name: string }[] }> {
    const [noteCount, notes, skillZones] = await Promise.all([
      db('candidate_notes').where({ candidate_id: id }).count<{ count: string }[]>('id as count').first(),
      db('candidate_notes').where({ candidate_id: id }).orderBy('created_at', 'desc').limit(20).select('description'),
      db('candidate_skill_zones as csz').join('skill_zones as sz', 'sz.id', 'csz.skill_zone_id').where('csz.candidate_id', id).orderBy('sz.name').select('sz.name'),
    ]);
    return { noteCount: Number(noteCount?.count ?? 0), notes, skillZones };
  },

  async resumeOwner(url: string): Promise<number | undefined> {
    const row = await db('candidates').where({ resume_url: url }).first('id');
    return row?.id;
  },

  /** Whether `id` is an active employee (for the "Referred By" field). */
  activeEmployeeExists(id: number): Promise<boolean> {
    return db('employees').where({ id, is_active: true }).first('id').then(Boolean);
  },

  // --- Notes ---

  async listNotes(candidateId: number): Promise<CandidateNote[]> {
    return db('candidate_notes as n')
      .leftJoin('users as u', 'u.id', 'n.created_by')
      .leftJoin('employees as e', 'e.id', 'u.employee_id')
      .where('n.candidate_id', candidateId)
      .orderBy('n.created_at', 'desc')
      .select('n.id', 'n.candidate_id', 'n.description', 'n.created_by', db.raw("coalesce(e.first_name || ' ' || e.last_name, u.username) as created_by_name"), 'n.created_at') as unknown as Promise<CandidateNote[]>;
  },

  async addNote(candidateId: number, description: string, userId: number): Promise<number> {
    const [created] = await db('candidate_notes').insert({ candidate_id: candidateId, description, created_by: userId }).returning('id');
    return created.id as number;
  },

  async findNote(id: number): Promise<{ id: number; candidate_id: number } | undefined> {
    return db('candidate_notes').where({ id }).first('id', 'candidate_id');
  },

  async removeNote(id: number): Promise<void> {
    await db('candidate_notes').where({ id }).delete();
  },

  // --- Skill zones ---

  async listSkillZones(candidateId: number): Promise<CandidateSkillZone[]> {
    return db('candidate_skill_zones as z')
      .join('skill_zones as sz', 'sz.id', 'z.skill_zone_id')
      .leftJoin('users as u', 'u.id', 'z.added_by')
      .leftJoin('employees as e', 'e.id', 'u.employee_id')
      .where('z.candidate_id', candidateId)
      .orderBy('z.added_on', 'desc')
      .select('z.id', 'z.candidate_id', 'z.skill_zone_id', 'sz.name as skill_zone_name', 'z.reason', 'z.added_by', db.raw("coalesce(e.first_name || ' ' || e.last_name, u.username) as added_by_name"), 'z.added_on') as unknown as Promise<CandidateSkillZone[]>;
  },

  async skillZoneExists(id: number): Promise<boolean> {
    return !!(await db('skill_zones').where({ id }).first('id'));
  },

  async addSkillZone(candidateId: number, skillZoneId: number, reason: string | null, userId: number): Promise<number> {
    const [created] = await db('candidate_skill_zones').insert({ candidate_id: candidateId, skill_zone_id: skillZoneId, reason, added_by: userId }).returning('id');
    return created.id as number;
  },

  async findSkillZoneEntry(id: number): Promise<{ id: number; candidate_id: number } | undefined> {
    return db('candidate_skill_zones').where({ id }).first('id', 'candidate_id');
  },

  async removeSkillZone(id: number): Promise<void> {
    await db('candidate_skill_zones').where({ id }).delete();
  },
};
