import type { Knex } from 'knex';

/**
 * A database set up with migrate + seed never got the default Configuration (9 tabs) and Organization (companies, departments,
 * job positions, job roles) permissions for the HR roles: those permissions were created by earlier migrations, so the seeder
 * didn't treat them as new. HR Manager gets every action, HR Executive view. A role that already holds any of them is left
 * exactly as it is, so nothing set in Roles & permissions is changed. There is nothing to undo: the grants are ordinary role
 * permissions that can be removed there.
 */
const ROLES: { key: string; actions: string[] | null }[] = [
  { key: 'hr_manager', actions: null }, // every action
  { key: 'hr_executive', actions: ['view'] },
];
const IN_SCOPE = "(p.key like 'employee.configuration\\_%' or p.key like 'settings.%')";

export async function up(knex: Knex): Promise<void> {
  for (const { key, actions } of ROLES) {
    await knex.raw(`
      insert into role_permissions (role_id, permission_id, scope)
      select r.id, p.id, 'all' from roles r cross join permissions p
      where r.key = ? and ${IN_SCOPE} ${actions ? 'and p.action = any(?)' : ''}
        and not exists (select 1 from role_permissions rp join permissions p2 on p2.id = rp.permission_id
          where rp.role_id = r.id and (p2.key like 'employee.configuration\\_%' or p2.key like 'settings.%'))
      on conflict (role_id, permission_id) do nothing`, actions ? [key, actions] : [key]);
  }
}

export async function down(): Promise<void> {
  // Nothing to undo (see above).
}
