import type { Knex } from 'knex';

/**
 * Employees may delete (withdraw) their own pending work type requests. A fresh database gets this grant from the
 * access-control seeder; this adds it to an existing Employee role. It changes nothing when the role or the
 * permission isn't there yet.
 */
const GRANT = `
  select r.id, p.id, 'own' from roles r, permissions p
  where r.key = 'employee' and p.key = 'employee.work_type_request.delete'`;

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`insert into role_permissions (role_id, permission_id, scope) ${GRANT} on conflict (role_id, permission_id) do nothing`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`delete from role_permissions where (role_id, permission_id) in (select r.id, p.id from roles r, permissions p
    where r.key = 'employee' and p.key = 'employee.work_type_request.delete')`);
}
