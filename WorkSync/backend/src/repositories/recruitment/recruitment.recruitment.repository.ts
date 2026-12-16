import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { escapeLike } from '../../utils/sqlText.js';
import type { Recruitment, RecruitmentStage } from '../../types/recruitment/recruitment.types.js';
import type { RecruitmentQuery, RecruitmentStageDraft } from '../../validators/recruitment/recruitment.recruitment.validator.js';

const COLUMNS = [
  'r.id', 'r.open_job_id', 'j.title as open_job_title', 'j.is_published as open_job_is_published', 'j.vacancies as open_job_vacancies', 'j.closing_date as open_job_closing_date',
  'j.status as open_job_status', 'r.title', 'r.description', 'r.start_date', 'r.status', 'r.closed_at', 'r.created_at',
  db.raw("coalesce((select array_agg(rm.employee_id) from recruitment_managers rm where rm.recruitment_id = r.id), '{}') as manager_ids"),
  db.raw('(select count(*)::int from recruitment_stages rs where rs.recruitment_id = r.id) as stage_count'),
];

function base() {
  return db('recruitments as r').join('open_jobs as j', 'j.id', 'r.open_job_id').select(...COLUMNS);
}

export const recruitmentRepository = {
  async list(filters: RecruitmentQuery): Promise<{ rows: Recruitment[]; total: number }> {
    const query = base();
    if (filters.search) {
      const like = escapeLike(filters.search);
      query.where((builder) => builder.whereILike('r.title', like).orWhereILike('j.title', like));
    }
    if (filters.status) query.where('r.status', filters.status);
    if (filters.open_job_id) query.where('r.open_job_id', filters.open_job_id);
    // Hides a paused hiring drive (job open but unpublished); closed recruitments stay listed as history.
    if (filters.published) query.where((builder) => builder.where('j.is_published', true).orWhere('r.status', 'closed'));
    const [counted, rows] = await Promise.all([
      db.count<{ count: string }[]>('* as count').from(query.clone().clearSelect().select('r.id').as('found')),
      query.clone().orderBy('r.created_at', 'desc').orderBy('r.id', 'desc').limit(filters.per_page).offset((filters.page - 1) * filters.per_page),
    ]);
    return { rows: rows as unknown as Recruitment[], total: Number(counted[0]?.count ?? 0) };
  },

  async findById(id: number): Promise<Recruitment | undefined> {
    return base().where('r.id', id).first() as unknown as Promise<Recruitment | undefined>;
  },

  async openJob(id: number): Promise<{ id: number; status: string; closing_date: string | null } | undefined> {
    return db('open_jobs').where({ id }).first('id', 'status', 'closing_date');
  },

  /** Whether the job already has a recruitment at all (open or closed): a job may have only one, ever. */
  async hasRecruitment(openJobId: number): Promise<boolean> {
    return !!(await db('recruitments').where({ open_job_id: openJobId }).first('id'));
  },

  /** Closes the job's own still-open recruitment(s) (there is normally at most one), returning the ids closed. */
  async closeOpenForJob(openJobId: number): Promise<number[]> {
    const ids = await db('recruitments').where({ open_job_id: openJobId, status: 'open' }).update({ status: 'closed', closed_at: db.fn.now(), updated_at: db.fn.now() }).returning('id');
    return ids.map((row: { id: number }) => row.id);
  },

  /** Reopens the job's own closed recruitment (there is at most one) when the job becomes Open again, returning the ids reopened. */
  async reopenForJob(openJobId: number): Promise<number[]> {
    const ids = await db('recruitments').where({ open_job_id: openJobId, status: 'closed' }).update({ status: 'open', closed_at: null, updated_at: db.fn.now() }).returning('id');
    return ids.map((row: { id: number }) => row.id);
  },

  /** Opens the recruitment with the stages written in the form, or the Stage Templates when none were sent. */
  async create(input: { open_job_id: number; title: string; description: string | null; start_date: string | null }, managerIds: number[], userId: number, stages?: RecruitmentStageDraft[]): Promise<number> {
    return db.transaction(async (trx) => {
      const [created] = await trx('recruitments').insert({ ...input, created_by: userId }).returning('id');
      const id = created.id as number;
      await setManagers(trx, id, managerIds);
      if (stages) await syncStages(trx, id, stages);
      else await copyStageTemplates(trx, id);
      return id;
    });
  },

  /** Saves the details and managers, and (when sent) the whole pipeline: stages added, renamed, re-ordered or removed, all in one transaction. */
  async update(id: number, input: { title: string; description: string | null; start_date: string | null }, managerIds: number[], stages?: RecruitmentStageDraft[]): Promise<void> {
    await db.transaction(async (trx) => {
      await trx('recruitments').where({ id }).update({ ...input, updated_at: trx.fn.now() });
      await setManagers(trx, id, managerIds);
      if (stages) await syncStages(trx, id, stages);
    });
  },

  /** Open jobs a recruitment can still be opened for from the Recruitments tab: Open, published, and with no recruitment yet (a job has only one, ever). */
  async openableJobs(): Promise<{ id: number; title: string; vacancies: number; closing_date: string | null }[]> {
    return db('open_jobs as j').where('j.status', 'open').where('j.is_published', true).whereNotExists(db('recruitments as r').whereRaw('r.open_job_id = j.id'))
      .orderBy('j.title').select('j.id', 'j.title', 'j.vacancies', 'j.closing_date');
  },

  /** The standard stages a new recruitment's pipeline starts from, in order. */
  async stageTemplates(): Promise<{ name: string; stage_type: string }[]> {
    return db('stage_templates').orderBy('sequence').select('name', 'stage_type');
  },

  async remove(id: number): Promise<void> {
    await db('recruitments').where({ id }).delete();
  },

  /** What deleting this recruitment would touch: candidates (blocks the delete, so shown up to 20 by name) and its managers and stages (removed automatically with it). */
  async usage(id: number): Promise<{ candidateCount: number; candidates: { name: string; email: string }[]; managerCount: number; stageCount: number }> {
    const [candidateCount, candidates, managerCount, stageCount] = await Promise.all([
      db('candidates').where({ recruitment_id: id }).count<{ count: string }[]>('id as count').first(),
      db('candidates').where({ recruitment_id: id }).orderBy('name').limit(20).select('name', 'email'),
      db('recruitment_managers').where({ recruitment_id: id }).count<{ count: string }[]>('recruitment_id as count').first(),
      db('recruitment_stages').where({ recruitment_id: id }).count<{ count: string }[]>('id as count').first(),
    ]);
    return { candidateCount: Number(candidateCount?.count ?? 0), candidates, managerCount: Number(managerCount?.count ?? 0), stageCount: Number(stageCount?.count ?? 0) };
  },

  async employeesExist(ids: number[]): Promise<Set<number>> {
    if (!ids.length) return new Set();
    return new Set((await db('employees').whereIn('id', ids).where('is_active', true).pluck('id')) as number[]);
  },

  /** Basic picker info (name, badge, department) for these employees, for the Stage Managers field. */
  async employeesBasicInfo(ids: number[]) {
    if (!ids.length) return [];
    return db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').whereIn('e.id', ids).where('e.is_active', true)
      .select('e.id', 'e.badge_id', 'e.photo_url', 'w.department_id', db.raw("trim(e.first_name || ' ' || coalesce(e.last_name, '')) as name"))
      .orderBy('e.first_name').orderBy('e.id');
  },

  /** Every active employee (basic picker info): any employee can be made a stage manager. */
  async activeEmployeesBasicInfo() {
    return db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').where('e.is_active', true)
      .select('e.id', 'e.badge_id', 'e.photo_url', 'w.department_id', db.raw("trim(e.first_name || ' ' || coalesce(e.last_name, '')) as name"))
      .orderBy('e.first_name').orderBy('e.id');
  },

  // --- Stages ---

  async listStages(recruitmentId: number): Promise<RecruitmentStage[]> {
    return stageBase().where('s.recruitment_id', recruitmentId).orderBy('s.sequence') as unknown as Promise<RecruitmentStage[]>;
  },

  async findStageById(id: number): Promise<RecruitmentStage | undefined> {
    return stageBase().where('s.id', id).first() as unknown as Promise<RecruitmentStage | undefined>;
  },

  async findStageBySequence(recruitmentId: number, sequence: number, exceptId?: number): Promise<RecruitmentStage | undefined> {
    const query = db('recruitment_stages').where({ recruitment_id: recruitmentId, sequence });
    if (exceptId) query.whereNot('id', exceptId);
    return query.first();
  },

  async nextStageSequence(recruitmentId: number): Promise<number> {
    const last = await db('recruitment_stages').where({ recruitment_id: recruitmentId }).max<{ max: number | null }>('sequence as max').first();
    return (last?.max ?? 0) + 1;
  },

  async createStage(recruitmentId: number, input: { name: string; stage_type: string; sequence: number }, managerIds: number[]): Promise<number> {
    return db.transaction(async (trx) => {
      const [created] = await trx('recruitment_stages').insert({ recruitment_id: recruitmentId, ...input }).returning('id');
      const id = created.id as number;
      await setStageManagers(trx, id, managerIds);
      return id;
    });
  },

  async updateStage(id: number, input: { name: string; stage_type: string; sequence: number }, managerIds: number[]): Promise<void> {
    await db.transaction(async (trx) => {
      await trx('recruitment_stages').where({ id }).update({ ...input, updated_at: trx.fn.now() });
      await setStageManagers(trx, id, managerIds);
    });
  },

  async removeStage(id: number): Promise<void> {
    await db('recruitment_stages').where({ id }).delete();
  },

  /**
   * What deleting this stage would touch: candidates currently placed in it (blocks the delete, so shown up to 20 by name) and its stage
   * managers (removed automatically with the stage, shown so the person knows who loses that assignment).
   */
  async stageUsage(id: number): Promise<{ candidateCount: number; candidates: { name: string; email: string }[]; managers: { name: string }[] }> {
    const [candidateCount, candidates, managers] = await Promise.all([
      db('candidates').where({ stage_id: id }).count<{ count: string }[]>('id as count').first(),
      db('candidates').where({ stage_id: id }).orderBy('name').limit(20).select('name', 'email'),
      db('stage_managers as sm').join('employees as e', 'e.id', 'sm.employee_id').where('sm.stage_id', id)
        .orderBy('e.first_name').select(db.raw("trim(concat(e.first_name, ' ', coalesce(e.last_name, ''))) as name")),
    ]);
    return { candidateCount: Number(candidateCount?.count ?? 0), candidates, managers };
  },

  /** Puts the stages in `orderedIds` order (1, 2, 3 ...). Two passes avoid the `(recruitment_id, sequence)` unique constraint colliding on the way. */
  async reorderStages(recruitmentId: number, orderedIds: number[]): Promise<void> {
    await db.transaction(async (trx) => {
      for (const [index, stageId] of orderedIds.entries()) {
        await trx('recruitment_stages').where({ id: stageId, recruitment_id: recruitmentId }).update({ sequence: -(index + 1) });
      }
      for (const [index, stageId] of orderedIds.entries()) {
        await trx('recruitment_stages').where({ id: stageId, recruitment_id: recruitmentId }).update({ sequence: index + 1, updated_at: trx.fn.now() });
      }
    });
  },
};

function stageBase() {
  return db('recruitment_stages as s').select(
    's.id', 's.recruitment_id', 's.name', 's.stage_type', 's.sequence', 's.created_at',
    db.raw("coalesce((select array_agg(sm.employee_id) from stage_managers sm where sm.stage_id = s.id), '{}') as manager_ids"),
  );
}

async function setManagers(trx: Knex.Transaction, recruitmentId: number, managerIds: number[]): Promise<void> {
  await trx('recruitment_managers').where({ recruitment_id: recruitmentId }).delete();
  if (managerIds.length) await trx('recruitment_managers').insert(managerIds.map((employee_id) => ({ recruitment_id: recruitmentId, employee_id })));
}

async function setStageManagers(trx: Knex.Transaction, stageId: number, managerIds: number[]): Promise<void> {
  await trx('stage_managers').where({ stage_id: stageId }).delete();
  if (managerIds.length) await trx('stage_managers').insert(managerIds.map((employee_id) => ({ stage_id: stageId, employee_id })));
}

/**
 * Makes the recruitment's stages exactly `drafts`, in that order: saved stages kept (matched by id) and renamed / retyped, new ones added, the rest removed. Every
 * stage goes to a temporary negative order first so the `(recruitment_id, sequence)` unique constraint never collides on the way.
 */
async function syncStages(trx: Knex.Transaction, recruitmentId: number, drafts: RecruitmentStageDraft[]): Promise<void> {
  const keptIds = drafts.flatMap((draft) => (draft.id ? [draft.id] : []));
  const remove = trx('recruitment_stages').where({ recruitment_id: recruitmentId });
  if (keptIds.length) remove.whereNotIn('id', keptIds);
  await remove.delete();
  for (const [index, keptId] of keptIds.entries()) await trx('recruitment_stages').where({ id: keptId, recruitment_id: recruitmentId }).update({ sequence: -(index + 1) });
  for (const [index, draft] of drafts.entries()) {
    const fields = { name: draft.name, stage_type: draft.stage_type, sequence: index + 1 };
    let stageId = draft.id;
    if (stageId) await trx('recruitment_stages').where({ id: stageId, recruitment_id: recruitmentId }).update({ ...fields, updated_at: trx.fn.now() });
    else stageId = (await trx('recruitment_stages').insert({ recruitment_id: recruitmentId, ...fields }).returning('id'))[0].id as number;
    await setStageManagers(trx, stageId, draft.manager_ids);
  }
}

/** New recruitments start from the standard stage templates (HR can add, edit or remove stages afterwards). */
async function copyStageTemplates(trx: Knex.Transaction, recruitmentId: number): Promise<void> {
  const templates = await trx('stage_templates').orderBy('sequence').select('name', 'stage_type', 'sequence');
  if (templates.length) {
    await trx('recruitment_stages').insert(templates.map((template) => ({ recruitment_id: recruitmentId, name: template.name, stage_type: template.stage_type, sequence: template.sequence })));
  }
}
