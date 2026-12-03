import type { Knex } from 'knex';
import { PERMISSIONS, SYSTEM_ROLES } from '../../constants/permissions.js';

/**
 * Syncs the permission catalog and the five system roles from `constants/permissions.ts`.
 * Default grants are written only for a role that has none yet, so changes made in the
 * Roles & Permissions screen are never overwritten.
 */
export async function seed(knex: Knex): Promise<void> {
  await knex.transaction(async (trx) => {
    await trx('permissions')
      .insert(PERMISSIONS.map(({ key, module, feature, action, label }) => ({ key, module, feature, action, label })))
      .onConflict('key').merge(['module', 'feature', 'action', 'label']);
    await trx('permissions').whereNotIn('key', PERMISSIONS.map((p) => p.key)).del();
    const permId = Object.fromEntries((await trx('permissions').select('id', 'key')).map((p) => [p.key, p.id as number]));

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
      if (Number(grantCount?.count ?? 0) === 0 && grants.length) {
        await trx('role_permissions').insert(grants.map(([key, scope]) => ({ role_id: id, permission_id: permId[key], scope })));
      }
      await trx('role_field_access')
        .insert(Object.entries(role.fields).map(([field_group, access]) => ({ role_id: id, field_group, access })))
        .onConflict(['role_id', 'field_group']).ignore();
    }
  });
}
