import type { Knex } from 'knex';

/**
 * A login holds at most one hand-picked role (Settings → Users & logins uses radio buttons). Employee and
 * Reporting Manager stay automatic and are never stored here. A login that had several keeps the widest one:
 * Super Admin first, then the role with the most permissions.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    delete from user_roles ur using (
      select ur2.user_id, ur2.role_id, row_number() over (
        partition by ur2.user_id
        order by r.grants_all desc, (select count(*) from role_permissions rp where rp.role_id = r.id) desc, r.id) as rank
      from user_roles ur2 join roles r on r.id = ur2.role_id
    ) ranked
    where ur.user_id = ranked.user_id and ur.role_id = ranked.role_id and ranked.rank > 1
  `);
  await knex.schema.alterTable('user_roles', (table) => table.unique(['user_id'], { indexName: 'user_roles_one_per_user' }));
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('user_roles', (table) => table.dropUnique(['user_id'], 'user_roles_one_per_user'));
}
