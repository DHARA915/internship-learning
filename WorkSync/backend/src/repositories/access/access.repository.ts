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
      ) select distinct id, key, name, grants_all, parent_role_id from tree order by id
    `, [roleIds]).then((result: { rows: AccessRole[] }) => result.rows);
    const ids = roles.map((role) => role.id);
    const [grants, fields] = await Promise.all([
      db('role_permissions as rp').join('permissions as p', 'p.id', 'rp.permission_id').whereIn('rp.role_id', ids)
        .select('rp.role_id', 'p.key', 'rp.scope') as Promise<GrantRow[]>,
      db('role_field_access').whereIn('role_id', ids).select('role_id', 'field_group', 'access') as Promise<FieldRow[]>,
    ]);
    return { roles, grants, fields };
  },

  /**
   * The HR rank (see access.service.ts) of each employee's login account, from the roles it holds and their ancestors.
   * Employees with no account, or no HR role, are missing from the result (rank "member").
   */
  async ranksOf(employeeIds: number[]): Promise<Map<number, number>> {
    if (!employeeIds.length) return new Map();
    const rows: { employee_id: number; hr_rank: number }[] = await db.raw(`
      with recursive held as (
        select u.employee_id, ur.role_id from users u join user_roles ur on ur.user_id = u.id where u.employee_id = any(?::int[])
        union
        select held.employee_id, role.parent_role_id from held join roles role on role.id = held.role_id where role.parent_role_id is not null
      )
      select held.employee_id, max(case when role.grants_all then 4 when role.key = 'hr_manager' then 3 when role.key = 'hr_executive' then 2 else 1 end) as hr_rank
      from held join roles role on role.id = held.role_id group by held.employee_id
    `, [employeeIds]).then((result: { rows: { employee_id: number; hr_rank: number }[] }) => result.rows);
    return new Map(rows.map((row) => [row.employee_id, Number(row.hr_rank)]));
  },

  /**
   * The active employees whose account holds `key` (any scope), through their roles and those roles' ancestors, or a role that grants everything.
   * For pickers that choose who is handed a permission-gated duty (a pipeline stage manager, an interview panel) — not the viewer's own scope.
   */
  async employeesWithPermission(key: string): Promise<Set<number>> {
    const rows: { employee_id: number }[] = await db.raw(`
      with recursive held as (
        select u.employee_id, ur.role_id from user_roles ur join users u on u.id = ur.user_id where u.employee_id is not null
        union
        select held.employee_id, r.parent_role_id from held join roles r on r.id = held.role_id where r.parent_role_id is not null
      )
      select distinct held.employee_id
      from held join roles r on r.id = held.role_id
      left join role_permissions rp on rp.role_id = r.id
      left join permissions p on p.id = rp.permission_id
      join employees e on e.id = held.employee_id and e.is_active
      where r.grants_all or p.key = :key
    `, { key }).then((result: { rows: { employee_id: number }[] }) => result.rows);
    return new Set(rows.map((row) => row.employee_id));
  },

  /** Full names of employees, for messages that say who was out of reach. */
  async namesOf(employeeIds: number[]): Promise<string[]> {
    const rows: { name: string }[] = await db('employees').whereIn('id', employeeIds).orderBy('first_name').select(db.raw("trim(first_name || ' ' || coalesce(last_name, '')) as name"));
    return rows.map((row) => row.name);
  },
};
