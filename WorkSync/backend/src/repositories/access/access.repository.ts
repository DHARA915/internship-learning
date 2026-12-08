import { db } from '../../config/database.js';
import type { AccessRole } from '../../types/access/access.types.js';

export interface GrantRow { role_id: number; key: string; scope: string }
export interface FieldRow { role_id: number; field_group: string; access: string }

/** Reads roles, their ancestors and their grants. */
export const accessRepository = {
  /** Role ids a user holds directly: assigned + automatic ("all users", "has direct reports"). */
  async baseRoleIds(userId: number, employeeId: number | null): Promise<number[]> {
    const rows: { id: number }[] = await db.raw(`
      select role_id as id from user_roles where user_id = :userId
      union select id from roles where auto_rule = 'all_users'
      union select id from roles where auto_rule = 'has_direct_reports' and :employeeId::int is not null and exists (
        select 1 from employee_work_info w join employees e on e.id = w.employee_id
        where w.reporting_manager_id = :employeeId::int and e.is_active)
    `, { userId, employeeId }).then((result: { rows: { id: number }[] }) => result.rows);
    return rows.map((row) => row.id);
  },

  /** The roles plus every ancestor (inheritance), with their grants and field access. */
  async expand(roleIds: number[]): Promise<{ roles: AccessRole[]; grants: GrantRow[]; fields: FieldRow[] }> {
    if (!roleIds.length) return { roles: [], grants: [], fields: [] };
    const roles: AccessRole[] = await db.raw(`
      with recursive tree as (
        select id, key, name, grants_all, parent_role_id from roles where id = any(?::int[])
        union
        select p.id, p.key, p.name, p.grants_all, p.parent_role_id from roles p join tree t on t.parent_role_id = p.id
      ) select distinct id, key, name, grants_all from tree order by id
    `, [roleIds]).then((result: { rows: AccessRole[] }) => result.rows);
    const ids = roles.map((role) => role.id);
    const [grants, fields] = await Promise.all([
      db('role_permissions as rp').join('permissions as p', 'p.id', 'rp.permission_id').whereIn('rp.role_id', ids)
        .select('rp.role_id', 'p.key', 'rp.scope') as Promise<GrantRow[]>,
      db('role_field_access').whereIn('role_id', ids).select('role_id', 'field_group', 'access') as Promise<FieldRow[]>,
    ]);
    return { roles, grants, fields };
  },
};
