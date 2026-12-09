import type { Knex } from 'knex';
import { PERMISSIONS, SYSTEM_ROLES } from '../../permissions/index.js';

/**
 * Syncs the permission catalog and the five system roles from the permission registry (`src/permissions`).
 * Default grants are written for a role that has none yet, and for permissions that are new in the catalog
 * (e.g. a new module), so changes made in the Roles & Permissions screen are never overwritten.
 */
export async function seed(knex: Knex): Promise<void> {
  await knex.transaction(async (trx) => {
    const known = new Set((await trx('permissions').select('key')).map((permission: { key: string }) => permission.key));
    const isNew = (key: string) => known.size > 0 && !known.has(key);
    await trx('permissions')
      .insert(PERMISSIONS.map(({ key, module, feature, action, label }) => ({ key, module, feature, action, label })))
      .onConflict('key').merge(['module', 'feature', 'action', 'label']);
    await trx('permissions').whereNotIn('key', PERMISSIONS.map((permission) => permission.key)).del();
    const permId = Object.fromEntries((await trx('permissions').select('id', 'key')).map((permission) => [permission.key, permission.id as number]));

    for (const role of SYSTEM_ROLES) {
      const parent = role.parent ? await trx('roles').where({ key: role.parent }).first('id') : null;
      const row = {
        key: role.key, name: role.name, description: role.description, parent_role_id: parent?.id ?? null,
        auto_rule: role.autoRule ?? null, grants_all: !!role.grantsAll, is_system: true,
      };
      await trx('roles').insert(row).onConflict('key').merge(['name', 'description', 'parent_role_id', 'auto_rule', 'grants_all', 'is_system']);
      const { id } = await trx('roles').where({ key: role.key }).first('id');

      const [grantCount] = await trx('role_permissions').where({ role_id: id }).count<{ count: string }[]>('* as count');
      const grants = Object.entries(role.grants);
      const fresh = Number(grantCount?.count ?? 0) === 0;
      const toAdd = grants.filter(([key]) => fresh || isNew(key));
      if (toAdd.length) {
        await trx('role_permissions').insert(toAdd.map(([key, scope]) => ({ role_id: id, permission_id: permId[key], scope })))
          .onConflict(['role_id', 'permission_id']).ignore();
      }
      await trx('role_field_access')
        .insert(Object.entries(role.fields).map(([field_group, access]) => ({ role_id: id, field_group, access })))
        .onConflict(['role_id', 'field_group']).ignore();
    }
  });
}
