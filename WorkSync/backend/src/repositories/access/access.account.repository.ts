import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { applyEmployeeScope } from './access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { AccountListItem, AccountQuery } from '../../types/access/access.account.types.js';

const escapeLike = (text: string) => text.replace(/[\\%_]/g, (match) => `\\${match}`);
const COLUMNS = [
  'u.id', 'u.username', 'u.email', 'u.full_name', 'u.employee_id', 'e.badge_id', 'e.photo_url', 'jp.name as job_position',
  'u.is_active', 'u.must_change_password', db.raw('coalesce(u.locked_until > now(), false) as locked'), 'u.last_login_at', 'u.created_at',
  db.raw(`coalesce((select json_agg(json_build_object('id', r.id, 'key', r.key, 'name', r.name) order by r.id)
    from user_roles ur join roles r on r.id = ur.role_id where ur.user_id = u.id), '[]') as roles`),
  // The automatic Reporting Manager role (same rule as access.repository baseRoleIds): an active employee reports to them.
  db.raw(`(u.employee_id is not null and exists (select 1 from employee_work_info rw join employees re on re.id = rw.employee_id
    where rw.reporting_manager_id = u.employee_id and re.is_active)) as is_reporting_manager`),
];

function base(ctx: ScopeCtx) {
  const queryBuilder = db('users as u').leftJoin('employees as e', 'e.id', 'u.employee_id')
    .leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').leftJoin('job_positions as jp', 'jp.id', 'w.job_position_id');
  // Accounts without an employee (system accounts) are visible only with scope "all".
  return ctx.scope === 'all' ? queryBuilder : applyEmployeeScope(queryBuilder, 'u.employee_id', ctx);
}

/** Login accounts and their assigned roles. */
export const accountRepository = {
  async list(accountQuery: AccountQuery, ctx: ScopeCtx): Promise<{ rows: AccountListItem[]; total: number }> {
    const queryBuilder = base(ctx);
    if (accountQuery.search) {
      const like = `%${escapeLike(accountQuery.search)}%`;
      queryBuilder.where((condition) => condition.where('u.username', 'ilike', like).orWhere('u.email', 'ilike', like).orWhere('u.full_name', 'ilike', like).orWhere('e.badge_id', 'ilike', like));
    }
    if (accountQuery.status === 'active') queryBuilder.where('u.is_active', true);
    if (accountQuery.status === 'inactive') queryBuilder.where('u.is_active', false);
    if (accountQuery.status === 'locked') queryBuilder.where('u.locked_until', '>', db.fn.now());
    const [[count], rows] = await Promise.all([
      queryBuilder.clone().count<{ count: string }[]>('u.id as count'),
      queryBuilder.clone().select(COLUMNS).orderBy('u.full_name').orderBy('u.id').limit(accountQuery.per_page).offset((accountQuery.page - 1) * accountQuery.per_page),
    ]);
    return { rows: rows as AccountListItem[], total: Number(count?.count ?? 0) };
  },

  async findById(id: number): Promise<AccountListItem | undefined> {
    return base({ scope: 'all', employeeId: null }).where('u.id', id).first(COLUMNS) as Promise<AccountListItem | undefined>;
  },

  /** Active employees in scope that have no login yet (for "Create login"). */
  candidates(ctx: ScopeCtx, search?: string) {
    const queryBuilder = applyEmployeeScope(db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id'), 'e.id', ctx)
      .where('e.is_active', true).whereNotExists((currentQueryBuilder) => currentQueryBuilder.from('users').whereRaw('users.employee_id = e.id'));
    if (search) {
      const like = `%${escapeLike(search)}%`;
      queryBuilder.where((condition) => condition.whereRaw("trim(e.first_name || ' ' || coalesce(e.last_name, '')) ilike ?", [like]).orWhere('e.badge_id', 'ilike', like));
    }
    return queryBuilder.orderBy('e.first_name').limit(200).select(
      'e.id', 'e.badge_id', 'e.photo_url', db.raw("trim(e.first_name || ' ' || coalesce(e.last_name, '')) as name"),
      db.raw('coalesce(w.email, e.email) as email'),
    ) as Promise<{ id: number; badge_id: string | null; photo_url: string | null; name: string; email: string | null }[]>;
  },

  employee(id: number) {
    return db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').where('e.id', id)
      .first('e.id', 'e.is_active', 'e.badge_id', db.raw("trim(e.first_name || ' ' || coalesce(e.last_name, '')) as name"), db.raw('coalesce(w.email, e.email) as email')) as
      Promise<{ id: number; is_active: boolean; badge_id: string | null; name: string; email: string | null } | undefined>;
  },

  usernameTaken(username: string): Promise<boolean> {
    return db('users').whereRaw('lower(username) = lower(?)', [username]).first('id').then(Boolean);
  },

  assignedRoleIds(userId: number): Promise<number[]> {
    return db('user_roles').where({ user_id: userId }).pluck('role_id');
  },

  /** Roles that can be assigned by hand (not automatic). */
  manualRoles(ids?: number[]) {
    const queryBuilder = db('roles').whereNull('auto_rule').orderBy('id').select('id', 'key', 'name', 'description', 'grants_all');
    if (ids) queryBuilder.whereIn('id', ids);
    return queryBuilder as Promise<{ id: number; key: string; name: string; description: string | null; grants_all: boolean }[]>;
  },

  async create(row: { username: string; email: string | null; full_name: string; employee_id: number; password_hash: string; temp_password_expires_at: Date },
    roleIds: number[], assignedBy: number): Promise<number> {
    return db.transaction(async (trx) => {
      const [{ id }] = await trx('users').insert({ ...row, must_change_password: true }).returning('id');
      if (roleIds.length) await trx('user_roles').insert(roleIds.map((role_id) => ({ user_id: id, role_id, assigned_by: assignedBy })));
      return id as number;
    });
  },

  /** Replaces assigned roles; signs the user out everywhere (privilege change → new session). */
  async setRoles(userId: number, roleIds: number[], assignedBy: number): Promise<void> {
    await db.transaction(async (trx) => {
      await trx('user_roles').where({ user_id: userId }).whereNotIn('role_id', roleIds.length ? roleIds : [0]).del();
      if (roleIds.length) {
        await trx('user_roles').insert(roleIds.map((role_id) => ({ user_id: userId, role_id, assigned_by: assignedBy }))).onConflict(['user_id', 'role_id']).ignore();
      }
      await trx('users').where({ id: userId }).update({ session_version: trx.raw('session_version + 1'), updated_at: trx.fn.now() });
    });
  },

  async setActive(userId: number, isActive: boolean): Promise<void> {
    await db('users').where({ id: userId }).update({ is_active: isActive, session_version: db.raw('session_version + 1'), updated_at: db.fn.now() });
  },

  async unlock(userId: number): Promise<void> {
    await db('users').where({ id: userId }).update({ failed_logins: 0, locked_until: null, updated_at: db.fn.now() });
  },

  /** Archived employees can't sign in: disable their logins and end their sessions. */
  async deactivateForEmployees(employeeIds: number[], trx: Knex = db): Promise<number[]> {
    if (!employeeIds.length) return [];
    const rows = await trx('users').whereIn('employee_id', employeeIds).where('is_active', true)
      .update({ is_active: false, session_version: trx.raw('session_version + 1'), updated_at: trx.fn.now() }).returning('id');
    return rows.map((row: { id: number }) => row.id);
  },

  /** Active Super Admins other than `exceptUserId`. */
  async otherActiveSuperAdmins(exceptUserId: number): Promise<number> {
    const [row] = await db('users as u').join('user_roles as ur', 'ur.user_id', 'u.id').join('roles as r', 'r.id', 'ur.role_id')
      .where('r.grants_all', true).where('u.is_active', true).whereNot('u.id', exceptUserId).countDistinct<{ count: string }[]>('u.id as count');
    return Number(row?.count ?? 0);
  },
};
