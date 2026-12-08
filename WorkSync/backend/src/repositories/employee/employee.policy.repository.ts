import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import type { AudienceInput } from '../../validators/employee/employee.policy.validator.js';
import type { PolicyAttachment, PolicyAudience, PolicyRow } from '../../types/employee/employee.policy.types.js';

const POLICY_COLS = ['p.id', 'p.title', 'p.body', 'p.is_visible_to_all', 'p.is_published', 'p.published_at', 'p.created_at', 'p.updated_at'];
const ATTACHMENT_COLS = ['id', 'policy_id', 'file_url', 'file_name', 'mime_type', 'size_bytes', 'created_at'];
const employeeName = "trim(e.first_name || ' ' || coalesce(e.last_name, ''))";

/**
 * Published policies an employee may read: published to all, or an audience row that names the employee,
 * their current department or their current job position.
 */
function visibleTo(queryBuilder: Knex.QueryBuilder, employeeId: number | null) {
  queryBuilder.where('p.is_published', true).andWhere((condition) => {
    condition.where('p.is_visible_to_all', true);
    if (employeeId !== null) {
      condition.orWhereRaw(`exists (select 1 from policy_audiences a
        left join employee_work_info wi on wi.employee_id = ?
        where a.policy_id = p.id
          and (a.employee_id = ? or a.department_id = wi.department_id or a.job_position_id = wi.job_position_id))`, [employeeId, employeeId]);
    }
  });
  return queryBuilder;
}

/** Employees an audience reaches (active only), each once. */
function audienceEmployees(audience: AudienceInput) {
  return db('employees as e')
    .leftJoin('employee_work_info as wi', 'wi.employee_id', 'e.id')
    .where('e.is_active', true)
    .andWhere((condition) => {
      if (audience.employee_ids.length) condition.orWhereIn('e.id', audience.employee_ids);
      if (audience.department_ids.length) condition.orWhereIn('wi.department_id', audience.department_ids);
      if (audience.job_position_ids.length) condition.orWhereIn('wi.job_position_id', audience.job_position_ids);
      if (!audience.employee_ids.length && !audience.department_ids.length && !audience.job_position_ids.length) condition.whereRaw('false');
    });
}

/** Employee → Policies & Discipline → Policies. */
export const policyRepository = {
  transaction: <T>(callback: (trx: Knex.Transaction) => Promise<T>) => db.transaction(callback),

  /**
   * Cards for the list. `employeeId` set = only what that employee may read; null = every policy, drafts included (HR),
   * with audience and attachment counts.
   */
  async list(queryBuilder: { search?: string; readerId: number | null; manage: boolean }): Promise<PolicyRow[]> {
    const query = db('policies as p').select(POLICY_COLS).orderBy([{ column: 'p.title', order: 'asc' }]);
    if (queryBuilder.search) query.whereILike('p.title', `%${queryBuilder.search}%`);
    if (!queryBuilder.manage) return visibleTo(query, queryBuilder.readerId);
    return query.select(
      db.raw('(select count(*)::int from policy_audiences a where a.policy_id = p.id and a.employee_id is not null) as employee_count'),
      db.raw('(select count(*)::int from policy_audiences a where a.policy_id = p.id and a.department_id is not null) as department_count'),
      db.raw('(select count(*)::int from policy_audiences a where a.policy_id = p.id and a.job_position_id is not null) as job_position_count'),
      db.raw('(select count(*)::int from policy_attachments f where f.policy_id = p.id) as attachment_count'),
    );
  },

  async findById(id: number): Promise<PolicyRow | undefined> {
    return db('policies as p').where('p.id', id).first(POLICY_COLS);
  },

  async isVisibleTo(id: number, employeeId: number | null) {
    return !!(await visibleTo(db('policies as p').where('p.id', id), employeeId).first('p.id'));
  },

  async audience(id: number): Promise<PolicyAudience> {
    const base = () => db('policy_audiences as a').where('a.policy_id', id);
    const [employees, departments, jobPositions] = await Promise.all([
      base().join('employees as e', 'e.id', 'a.employee_id').select('e.id', db.raw(`${employeeName} as name`)).orderBy('e.first_name'),
      base().join('departments as d', 'd.id', 'a.department_id').select('d.id', 'd.name').orderBy('d.name'),
      base().join('job_positions as j', 'j.id', 'a.job_position_id').leftJoin('departments as d', 'd.id', 'j.department_id')
        .select('j.id', 'j.name', 'd.name as department').orderBy('j.name'),
    ]);
    return { employees, departments, job_positions: jobPositions };
  },

  async attachments(policyId: number): Promise<PolicyAttachment[]> {
    return db('policy_attachments').where({ policy_id: policyId }).orderBy('id').select(ATTACHMENT_COLS);
  },

  async countAttachments(policyId: number, trx: Knex = db) {
    const [row] = await trx('policy_attachments').where({ policy_id: policyId }).count<{ count: string }[]>('id as count');
    return Number(row?.count ?? 0);
  },

  async create(row: Record<string, unknown>, trx: Knex): Promise<number> {
    const [created] = await trx('policies').insert(row).returning('id');
    return (created as { id: number }).id;
  },

  async update(id: number, row: Record<string, unknown>, trx: Knex = db) {
    return trx('policies').where({ id }).update({ ...row, updated_at: trx.fn.now() });
  },

  /** Replaces the whole audience of a policy. */
  async setAudience(policyId: number, audience: AudienceInput, trx: Knex) {
    await trx('policy_audiences').where({ policy_id: policyId }).del();
    const rows = [
      ...audience.employee_ids.map((employee_id) => ({ policy_id: policyId, employee_id })),
      ...audience.department_ids.map((department_id) => ({ policy_id: policyId, department_id })),
      ...audience.job_position_ids.map((job_position_id) => ({ policy_id: policyId, job_position_id })),
    ];
    if (rows.length) await trx('policy_audiences').insert(rows);
  },

  /** Ids of the audience as saved, to compare with an edit. */
  async audienceIds(policyId: number): Promise<AudienceInput> {
    const rows = await db('policy_audiences').where({ policy_id: policyId }).select('employee_id', 'department_id', 'job_position_id');
    const pick = (column: 'employee_id' | 'department_id' | 'job_position_id') => rows.map((row) => row[column] as number | null).filter((value): value is number => value !== null);
    return { employee_ids: pick('employee_id'), department_ids: pick('department_id'), job_position_ids: pick('job_position_id') };
  },

  /** Deletes a policy; returns its attachment URLs (files to remove), or undefined when it does not exist. */
  async remove(id: number): Promise<string[] | undefined> {
    return db.transaction(async (trx) => {
      const files = await trx('policy_attachments').where({ policy_id: id }).pluck('file_url');
      const deleted = await trx('policies').where({ id }).del();
      return deleted ? (files as string[]) : undefined;
    });
  },

  async addAttachments(rows: Omit<PolicyAttachment, 'id' | 'created_at'>[], trx: Knex = db): Promise<PolicyAttachment[]> {
    return trx('policy_attachments').insert(rows).returning(ATTACHMENT_COLS);
  },

  /** Deletes one attachment; returns its file URL (or undefined when it does not exist). */
  async removeAttachment(policyId: number, attachmentId: number): Promise<string | undefined> {
    const [row] = await db('policy_attachments').where({ id: attachmentId, policy_id: policyId }).del().returning(['file_url']);
    return row?.file_url;
  },

  /** The policy an uploaded file belongs to (for /uploads access checks). */
  async attachmentPolicy(fileUrl: string): Promise<number | undefined> {
    return (await db('policy_attachments').where({ file_url: fileUrl }).first('policy_id'))?.policy_id;
  },

  /** Ids from the list that do not exist (employees: or are not active). */
  async missing(table: 'employees' | 'departments' | 'job_positions', ids: number[]): Promise<number[]> {
    if (!ids.length) return [];
    const queryBuilder = db(table).whereIn('id', ids);
    if (table === 'employees') queryBuilder.where('is_active', true);
    const found = new Set((await queryBuilder.pluck('id')) as number[]);
    return ids.filter((id) => !found.has(id));
  },

  /** Who an audience reaches: the total, and the first `limit` employees by name. */
  async previewAudience(audience: AudienceInput, limit = 200) {
    const [[count], employees] = await Promise.all([
      audienceEmployees(audience).countDistinct<{ count: string }[]>('e.id as count'),
      audienceEmployees(audience)
        .leftJoin('departments as d', 'd.id', 'wi.department_id')
        .leftJoin('job_positions as j', 'j.id', 'wi.job_position_id')
        .select('e.id', db.raw(`${employeeName} as name`), 'd.name as department', 'j.name as job_position')
        .orderBy(['e.first_name', 'e.id']).limit(limit),
    ]);
    return { count: Number(count?.count ?? 0), employees };
  },
};
