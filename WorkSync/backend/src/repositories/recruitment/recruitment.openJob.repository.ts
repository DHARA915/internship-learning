import { db } from '../../config/database.js';
import { escapeLike } from '../../utils/sqlText.js';
import type { OpenJob } from '../../types/recruitment/recruitment.types.js';
import type { OpenJobInput, OpenJobQuery } from '../../validators/recruitment/recruitment.openJob.validator.js';

const COLUMNS = [
  'j.id', 'j.title', 'j.code', 'j.department_id', 'd.name as department_name', 'j.job_position_id', 'p.name as job_position_name',
  'j.vacancies', 'j.employment_type', 'j.location', 'j.experience_min', 'j.experience_max', 'j.salary_min', 'j.salary_max', 'j.description', 'j.requirements',
  'j.closing_date', 'j.status', 'j.is_published', 'j.published_at', 'j.created_at',
];

function base() {
  return db('open_jobs as j').leftJoin('departments as d', 'd.id', 'j.department_id').leftJoin('job_positions as p', 'p.id', 'j.job_position_id').select(...COLUMNS);
}

/** Recruitment → Open Jobs: the vacancies, before a recruitment (hiring drive) is opened for one. */
export const openJobRepository = {
  async list(filters: OpenJobQuery): Promise<{ rows: OpenJob[]; total: number }> {
    const query = base();
    if (filters.search) {
      const like = escapeLike(filters.search);
      query.where((builder) => builder.whereILike('j.title', like).orWhereILike('j.code', like).orWhereILike('d.name', like).orWhereILike('p.name', like));
    }
    if (filters.status) query.where('j.status', filters.status);
    if (filters.is_published) query.where('j.is_published', filters.is_published === 'true');
    if (filters.department_id) query.where('j.department_id', filters.department_id);
    if (filters.job_position_id) query.where('j.job_position_id', filters.job_position_id);
    if (filters.employment_type) query.where('j.employment_type', filters.employment_type);
    if (filters.closing_from) query.where('j.closing_date', '>=', filters.closing_from);
    if (filters.closing_to) query.where('j.closing_date', '<=', filters.closing_to);
    const [counted, rows] = await Promise.all([
      db.count<{ count: string }[]>('* as count').from(query.clone().clearSelect().select('j.id').as('found')),
      query.clone().orderBy('j.created_at', 'desc').orderBy('j.id', 'desc').limit(filters.per_page).offset((filters.page - 1) * filters.per_page),
    ]);
    return { rows: rows as unknown as OpenJob[], total: Number(counted[0]?.count ?? 0) };
  },

  async findById(id: number): Promise<OpenJob | undefined> {
    return base().where('j.id', id).first() as unknown as Promise<OpenJob | undefined>;
  },

  /** Another job already has this code (capitals ignored). */
  async codeTaken(code: string): Promise<boolean> {
    return !!(await db('open_jobs').whereRaw('lower(code) = lower(?)', [code]).first('id'));
  },

  /** Next code in the JOB-0001 sequence (ignores custom codes that don't follow the pattern). */
  async nextCode(): Promise<string> {
    const row = await db('open_jobs').whereRaw("code ~ '^JOB-[0-9]+$'").max<{ max: number | null }>({ max: db.raw('substring(code from 5)::int') }).first();
    return `JOB-${String((row?.max ?? 0) + 1).padStart(4, '0')}`;
  },

  async create(input: OpenJobInput & { code: string }, userId: number): Promise<number> {
    const [created] = await db('open_jobs').insert({ ...input, is_published: false, created_by: userId }).returning('id');
    return created.id as number;
  },

  async update(id: number, input: OpenJobInput, unpublish: boolean): Promise<void> {
    await db('open_jobs').where({ id }).update({ ...input, ...(unpublish ? { is_published: false } : {}), updated_at: db.fn.now() });
  },

  async setPublished(id: number, isPublished: boolean): Promise<void> {
    await db('open_jobs').where({ id }).update({ is_published: isPublished, published_at: isPublished ? db.fn.now() : null, updated_at: db.fn.now() });
  },

  async remove(id: number): Promise<void> {
    await db('open_jobs').where({ id }).delete();
  },

  async departmentExists(id: number): Promise<boolean> {
    return !!(await db('departments').where({ id }).first('id'));
  },

  async jobPositionExists(id: number): Promise<boolean> {
    return !!(await db('job_positions').where({ id }).first('id'));
  },

  /** Open jobs whose closing date has already passed, for the auto-close job. */
  async dueToClose(today: string): Promise<{ id: number; title: string }[]> {
    return db('open_jobs').where({ status: 'open' }).where('closing_date', '<', today).select('id', 'title');
  },

  /** Closes an expired job: takes it off the careers page and marks it closed. */
  async closeExpired(id: number): Promise<void> {
    await db('open_jobs').where({ id }).update({ status: 'closed', is_published: false, updated_at: db.fn.now() });
  },
};
