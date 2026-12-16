import { db } from '../../config/database.js';
import { today } from '../../utils/date.js';
import { escapeLike } from '../../utils/sqlText.js';
import type { PublicOpening } from '../../types/recruitment/recruitment.types.js';
import type { PublicOpeningQuery } from '../../validators/recruitment/recruitment.public.validator.js';

/** `description` is the job's own (rich-text) description, falling back to the recruitment's plain one when the job has none. */
const COLUMNS = [
  'r.id', 'r.title', db.raw("coalesce(nullif(trim(j.description), ''), r.description) as description"), 'r.created_at', 'j.title as open_job_title', 'j.department_id', 'd.name as department_name',
  'j.job_position_id', 'p.name as job_position_name', 'j.vacancies', 'j.employment_type', 'j.location',
  'j.experience_min', 'j.experience_max', 'j.salary_min', 'j.salary_max', 'j.requirements', 'j.closing_date',
];

/** Only recruitments whose job is open, published and not past its closing date (checked here too, so a job vanishes the day after its deadline without waiting for the hourly auto-close), and whose recruitment itself is open: the openings a visitor may apply to. */
function base() {
  return db('recruitments as r')
    .join('open_jobs as j', 'j.id', 'r.open_job_id')
    .leftJoin('departments as d', 'd.id', 'j.department_id')
    .leftJoin('job_positions as p', 'p.id', 'j.job_position_id')
    .where('r.status', 'open')
    .andWhere('j.status', 'open')
    .andWhere('j.is_published', true)
    .andWhere('j.closing_date', '>=', today())
    .select(...COLUMNS);
}

export const publicOpeningRepository = {
  async list(filters: PublicOpeningQuery): Promise<{ rows: PublicOpening[]; total: number }> {
    const query = base();
    if (filters.search) {
      const like = escapeLike(filters.search);
      query.where((builder) => builder.whereILike('r.title', like).orWhereILike('j.title', like).orWhereILike('d.name', like));
    }
    if (filters.employment_type) query.where('j.employment_type', filters.employment_type);
    if (filters.location) query.whereILike('j.location', escapeLike(filters.location));
    if (filters.experience !== undefined) {
      const years = filters.experience;
      query.where('j.experience_min', '<=', years).andWhere((builder) => builder.whereNull('j.experience_max').orWhere('j.experience_max', '>=', years));
    }
    if (filters.min_salary !== undefined) {
      query.whereRaw('coalesce(j.salary_max, j.salary_min) >= ?', [filters.min_salary]);
    }
    const [counted, rows] = await Promise.all([
      db.count<{ count: string }[]>('* as count').from(query.clone().clearSelect().select('r.id').as('found')),
      query.clone().orderBy('r.created_at', 'desc').limit(filters.per_page).offset((filters.page - 1) * filters.per_page),
    ]);
    return { rows: rows as unknown as PublicOpening[], total: Number(counted[0]?.count ?? 0) };
  },

  async findById(id: number): Promise<PublicOpening | undefined> {
    return base().where('r.id', id).first() as unknown as Promise<PublicOpening | undefined>;
  },

  /** The "Company Careers Page" source every public application is filed under (seeded in recruitment configuration). */
  async careersSourceId(): Promise<number | undefined> {
    const row = await db('recruitment_sources').whereRaw('lower(name) = lower(?)', ['Company Careers Page']).first('id');
    return row?.id;
  },
};
