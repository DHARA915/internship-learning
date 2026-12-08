import { db } from '../../config/database.js';

export interface RoleRow {
  id: number; key: string; name: string; description: string | null; parent_role_id: number | null;
  auto_rule: string | null; grants_all: boolean; is_system: boolean; user_count: number;
}

/** Roles, their grants and field access. */
export const roleRepository = {
  list(): Promise<RoleRow[]> {
    return db('roles as r').orderBy('r.id').select('r.id', 'r.key', 'r.name', 'r.description', 'r.parent_role_id', 'r.auto_rule', 'r.grants_all', 'r.is_system',
      db.raw('(select count(*)::int from user_roles ur join users u on u.id = ur.user_id where ur.role_id = r.id and u.is_active) as user_count'));
  },

  findById(id: number): Promise<RoleRow | undefined> {
    return db('roles').where({ id }).first('*', db.raw('0 as user_count'));
  },

  /** Own grants and field access of every role (not inherited). */
  async grantsByRole(): Promise<{ grants: { role_id: number; key: string; scope: string }[]; fields: { role_id: number; field_group: string; access: string }[] }> {
    const [grants, fields] = await Promise.all([
      db('role_permissions as rp').join('permissions as p', 'p.id', 'rp.permission_id').select('rp.role_id', 'p.key', 'rp.scope'),
      db('role_field_access').select('role_id', 'field_group', 'access'),
    ]);
    return { grants, fields };
  },

  permissionIds(keys: string[]): Promise<{ id: number; key: string }[]> {
    return keys.length ? db('permissions').whereIn('key', keys).select('id', 'key') : Promise.resolve([]);
  },

  async create(row: { key: string; name: string; description: string | null; parent_role_id: number | null }): Promise<number> {
    const [{ id }] = await db('roles').insert(row).returning('id');
    return id as number;
  },

  async update(id: number, meta: { name: string; description: string | null },
    grants: { permission_id: number; scope: string }[], fields: { field_group: string; access: string }[]): Promise<void> {
    await db.transaction(async (trx) => {
      await trx('roles').where({ id }).update({ ...meta, updated_at: trx.fn.now() });
      await trx('role_permissions').where({ role_id: id }).del();
      if (grants.length) await trx('role_permissions').insert(grants.map((grant) => ({ role_id: id, ...grant })));
      await trx('role_field_access').where({ role_id: id }).del();
      if (fields.length) await trx('role_field_access').insert(fields.map((field) => ({ role_id: id, ...field })));
    });
  },

  async hasUsersOrChildren(id: number): Promise<boolean> {
    const [users, children] = await Promise.all([db('user_roles').where({ role_id: id }).first('user_id'), db('roles').where({ parent_role_id: id }).first('id')]);
    return !!users || !!children;
  },

  async remove(id: number): Promise<void> {
    await db('roles').where({ id }).del();
  },
};
