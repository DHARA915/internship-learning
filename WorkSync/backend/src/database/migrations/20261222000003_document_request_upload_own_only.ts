import type { Knex } from 'knex';

/**
 * Document Requests: only the employee uploads, changes or removes their own document. HR Manager no longer has
 * "upload for everyone"; like every role it keeps "upload own" from Employee. Admin / HR approve, reject and delete.
 */
const ROLE = 'hr_manager';
const KEY = 'employee.document_request.upload';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(
    'delete from role_permissions where (role_id, permission_id) in (select r.id, p.id from roles r, permissions p where r.key = ? and p.key = ?)',
    [ROLE, KEY],
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(
    `insert into role_permissions (role_id, permission_id, scope) select r.id, p.id, 'all' from roles r, permissions p where r.key = ? and p.key = ?
     on conflict (role_id, permission_id) do nothing`,
    [ROLE, KEY],
  );
}
