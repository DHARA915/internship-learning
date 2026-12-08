import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { applyEmployeeScope } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { DocumentRequest, DocumentRequestItem } from '../../types/employee/employee.documentRequest.types.js';
import type { DocumentRequestQuery } from '../../validators/employee/employee.documentRequest.validator.js';

const NAME = (alias: string) => `trim(${alias}.first_name || ' ' || coalesce(${alias}.last_name, ''))`;
const PERSON = `json_build_object('id', e.id, 'name', ${NAME('e')}, 'badge_id', e.badge_id, 'photo_url', e.photo_url, 'is_active', e.is_active, 'department', d.name, 'job_position', j.name)`;
const BUMP = () => db.raw('version + 1');
const WORK_FILTERS = ['company_id', 'department_id', 'job_position_id', 'job_role_id', 'shift_id', 'work_type_id', 'reporting_manager_id'] as const;

const GROUP_COLS = [
  'g.id', 'g.title', 'g.format', 'g.max_size_mb', 'g.description', 'g.version', 'cu.full_name as created_by_name',
  'uu.full_name as updated_by_name', 'g.created_at',
];
const groups = () => db('document_requests as g').leftJoin('users as cu', 'cu.id', 'g.created_by').leftJoin('users as uu', 'uu.id', 'g.updated_by');

const ITEM_COLS = [
  'i.id', 'i.document_request_id', db.raw(`${PERSON} as employee`), 'i.status', 'i.file_url', 'i.file_name', 'i.mime_type', 'i.size_bytes',
  db.raw("to_char(i.issue_date, 'YYYY-MM-DD') as issue_date"), db.raw("to_char(i.expiry_date, 'YYYY-MM-DD') as expiry_date"),
  'i.reject_reason', 'pu.full_name as uploaded_by_name', 'i.uploaded_at', 'du.full_name as decided_by_name', 'i.decided_at',
  'uu.full_name as updated_by_name', 'i.version',
];
const items = () => db('document_request_items as i')
  .join('employees as e', 'e.id', 'i.employee_id')
  .leftJoin('employee_work_info as w', 'w.employee_id', 'e.id')
  .leftJoin('departments as d', 'd.id', 'w.department_id')
  .leftJoin('job_positions as j', 'j.id', 'w.job_position_id')
  .leftJoin('users as pu', 'pu.id', 'i.uploaded_by')
  .leftJoin('users as du', 'du.id', 'i.decided_by')
  .leftJoin('users as uu', 'uu.id', 'i.updated_by');

/** Items of employees within the view scope (own / direct reports / all). */
const visible = (queryBuilder: Knex.QueryBuilder, ctx: ScopeCtx) =>
  (ctx.scope === 'all' ? queryBuilder : queryBuilder.whereIn('i.employee_id', applyEmployeeScope(db('employees as se').select('se.id'), 'se.id', ctx)));

export type ItemRaw = {
  id: number; document_request_id: number; employee_id: number; status: string; file_url: string | null; file_name: string | null;
  mime_type: string | null; size_bytes: number | null; uploaded_by: number | null; version: number;
};

/** Employee → Requests → Document Requests. */
export const documentRequestRepository = {
  transaction: <T>(callback: (trx: Knex.Transaction) => Promise<T>) => db.transaction(callback),

  /** Visible items (filtered), newest request first, employees by name. */
  async listItems(filters: DocumentRequestQuery, ctx: ScopeCtx, requestId?: number): Promise<DocumentRequestItem[]> {
    const queryBuilder = visible(items().select(...ITEM_COLS), ctx);
    if (requestId) queryBuilder.where('i.document_request_id', requestId);
    if (filters.status) queryBuilder.where('i.status', filters.status);
    if (filters.submitted) queryBuilder.where('i.status', 'requested')[filters.submitted === 'true' ? 'whereNotNull' : 'whereNull']('i.file_url');
    if (filters.employee_id) queryBuilder.where('i.employee_id', filters.employee_id);
    if (filters.name_or_badge) {
      const like = `%${filters.name_or_badge}%`;
      queryBuilder.where((condition) => condition.whereRaw(`${NAME('e')} ilike ?`, [like]).orWhereILike('e.badge_id', like));
    }
    for (const filterKey of WORK_FILTERS) if (filters[filterKey]) queryBuilder.where(`w.${filterKey}`, filters[filterKey]!);
    if (filters.gender) queryBuilder.where('e.gender', filters.gender);
    if (filters.is_active) queryBuilder.where('e.is_active', filters.is_active === 'true');
    if (filters.request_ids) queryBuilder.whereIn('i.document_request_id', filters.request_ids.split(',').map(Number));
    if (filters.format) queryBuilder.whereIn('i.document_request_id', db('document_requests').where('format', filters.format).select('id'));
    return queryBuilder.orderByRaw(`i.document_request_id desc, ${NAME('e')}, i.id`);
  },

  /** Requests by id; `all` = every request (HR also sees requests whose employees are all gone). */
  async listGroups(ids: number[] | 'all', format?: string): Promise<DocumentRequest[]> {
    const queryBuilder = groups().select(...GROUP_COLS).orderBy('g.id', 'desc');
    if (ids !== 'all') queryBuilder.whereIn('g.id', ids);
    if (format) queryBuilder.where('g.format', format);
    return queryBuilder;
  },

  async group(id: number): Promise<DocumentRequest | undefined> {
    return groups().where('g.id', id).first(...GROUP_COLS);
  },

  async item(id: number, ctx: ScopeCtx): Promise<DocumentRequestItem | undefined> {
    return visible(items().where('i.id', id), ctx).first(...ITEM_COLS);
  },

  /** Raw item (unscoped) for checks and file handling. */
  async itemRaw(id: number, trx: Knex = db): Promise<ItemRaw | undefined> {
    return trx('document_request_items').where({ id }).first();
  },

  async groupItems(groupId: number, trx: Knex = db): Promise<ItemRaw[]> {
    return trx('document_request_items').where({ document_request_id: groupId });
  },

  /** Every (request, employee) pair of the given requests, visible or not (group edit / delete needs to reach them all). */
  async groupEmployees(groupIds: number[]): Promise<{ document_request_id: number; employee_id: number }[]> {
    return groupIds.length ? db('document_request_items').whereIn('document_request_id', groupIds).select('document_request_id', 'employee_id') : [];
  },

  /** The ids among `ids` within the scope. */
  async inScope(ids: number[], ctx: ScopeCtx): Promise<Set<number>> {
    if (!ids.length) return new Set();
    if (ctx.scope === 'all') return new Set(ids);
    return new Set((await applyEmployeeScope(db('employees as e').whereIn('e.id', [...new Set(ids)]), 'e.id', ctx).pluck('e.id')) as number[]);
  },

  /** Active employees among `ids`. */
  async activeEmployees(ids: number[]): Promise<Set<number>> {
    return new Set((await db('employees').whereIn('id', ids).where('is_active', true).pluck('id')) as number[]);
  },

  async createGroup(row: Record<string, unknown>, employeeIds: number[]): Promise<number> {
    return db.transaction(async (trx) => {
      const [{ id }] = await trx('document_requests').insert(row).returning('id');
      await trx('document_request_items').insert(employeeIds.map((employee_id) => ({ document_request_id: id, employee_id, updated_by: row.created_by })));
      return id as number;
    });
  },

  /**
   * Saves a request if nobody changed it since `version` (false = someone did). Adds / removes employees in the same
   * transaction; returns the files of removed items so they can be deleted.
   */
  async updateGroup(id: number, version: number, row: Record<string, unknown>, add: number[], removeIds: number[]): Promise<string[] | false> {
    return db.transaction(async (trx) => {
      const queryBuilder = await trx('document_requests').where({ id, version }).update({ ...row, version: BUMP(), updated_at: trx.fn.now() });
      if (!queryBuilder) return false;
      const gone = removeIds.length ? await trx('document_request_items').whereIn('id', removeIds).del().returning('file_url') : [];
      if (add.length) {
        await trx('document_request_items').insert(add.map((employee_id) => ({ document_request_id: id, employee_id, updated_by: row.updated_by })))
          .onConflict(['document_request_id', 'employee_id']).ignore();
      }
      return (gone as { file_url: string | null }[]).map((group) => group.file_url).filter((url): url is string => !!url);
    });
  },

  /** Deletes requests (their items go with them); returns the item files. */
  async removeGroups(ids: number[]): Promise<string[]> {
    return db.transaction(async (trx) => {
      const files = await trx('document_request_items').whereIn('document_request_id', ids).whereNotNull('file_url').pluck('file_url');
      await trx('document_requests').whereIn('id', ids).del();
      return files as string[];
    });
  },

  /** Updates an item if nobody changed it since `version` (undefined = no check). Returns false when it changed. */
  async updateItem(id: number, version: number | undefined, row: Record<string, unknown>, trx: Knex = db): Promise<boolean> {
    const queryBuilder = trx('document_request_items').where({ id });
    if (version !== undefined) queryBuilder.where({ version });
    return (await queryBuilder.update({ ...row, version: BUMP(), updated_at: trx.fn.now() })) > 0;
  },

  async removeItems(ids: number[]): Promise<string[]> {
    const rows = await db('document_request_items').whereIn('id', ids).del().returning('file_url');
    return (rows as { file_url: string | null }[]).map((row) => row.file_url).filter((url): url is string => !!url);
  },

  async userName(id: number | null): Promise<string | null> {
    return id ? ((await db('users').where({ id }).first('full_name'))?.full_name ?? null) : null;
  },

  /** The profile copy of an approved item (Documents tab). */
  async addProfileDocument(row: Record<string, unknown>, trx: Knex) {
    await trx('employee_documents').insert(row);
  },
  async removeProfileDocument(itemId: number, trx: Knex): Promise<string | undefined> {
    const [row] = await trx('employee_documents').where({ document_request_item_id: itemId }).del().returning('file_url');
    return (row as { file_url: string } | undefined)?.file_url;
  },

  /** Owner of a document request file (for /uploads access). */
  async fileOwner(url: string): Promise<number | undefined> {
    return (await db('document_request_items').where({ file_url: url }).first('employee_id'))?.employee_id;
  },

  /** Employees the viewer may ask for documents (the create / edit scope). */
  async options(ctx: ScopeCtx) {
    const emp = db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id')
      .leftJoin('departments as d', 'd.id', 'w.department_id').leftJoin('job_positions as j', 'j.id', 'w.job_position_id')
      .where('e.is_active', true).orderByRaw(NAME('e'));
    return {
      employees: await applyEmployeeScope(emp, 'e.id', ctx).select('e.id', db.raw(`${NAME('e')} as name`), 'e.badge_id', 'e.photo_url',
        'd.name as department', 'j.name as job_position', 'w.department_id', 'w.job_position_id', 'w.company_id'),
    };
  },
};
