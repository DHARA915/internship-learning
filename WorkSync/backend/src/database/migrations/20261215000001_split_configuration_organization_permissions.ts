import type { Knex } from 'knex';

/**
 * Permissions per tab / page instead of one per screen:
 *   employee.configuration.<action> → employee.configuration_<tab>.<action> (9 Configuration tabs)
 *   settings.organization.<action>  → settings.<company|department|job_position|job_role>.<action>
 * Every role keeps what it had: each old grant is copied (same scope) to every new key, then the old keys go.
 * Written out here (not imported) so the migration never changes when the catalog does.
 */
const SPLITS: { from: string; module: string; to: [feature: string, label: string][] }[] = [
  {
    from: 'employee.configuration', module: 'employee', to: [
      ['configuration_shift', 'Shift'], ['configuration_shift_schedule', 'Shift Schedule'], ['configuration_rotating_shift', 'Rotating Shift'],
      ['configuration_work_type', 'Work Type'], ['configuration_rotating_work_type', 'Rotating Work Type'],
      ['configuration_employee_type', 'Employee Type'], ['configuration_employee_tag', 'Employee Tag'],
      ['configuration_additional_info', 'Additional Info'], ['configuration_disciplinary_action_type', 'Disciplinary Action Type'],
    ],
  },
  {
    from: 'settings.organization', module: 'settings', to: [
      ['company', 'Companies'], ['department', 'Departments'], ['job_position', 'Job Positions'], ['job_role', 'Job Roles'],
    ],
  },
];
const ACTIONS = ['view', 'create', 'edit', 'delete'];

export async function up(knex: Knex): Promise<void> {
  for (const split of SPLITS) {
    for (const action of ACTIONS) {
      const old = await knex('permissions').where({ key: `${split.from}.${action}` }).first('id');
      const rows = split.to.map(([feature, label]) => ({ key: `${split.module}.${feature}.${action}`, module: split.module, feature, action, label }));
      const created: { id: number }[] = await knex('permissions').insert(rows).onConflict('key').merge(['label']).returning('id');
      if (!old) continue;
      const grants: { role_id: number; scope: string }[] = await knex('role_permissions').where({ permission_id: old.id }).select('role_id', 'scope');
      const copies = grants.flatMap((grant) => created.map((part) => ({ role_id: grant.role_id, permission_id: part.id, scope: grant.scope })));
      if (copies.length) await knex('role_permissions').insert(copies).onConflict(['role_id', 'permission_id']).ignore();
    }
    await knex('permissions').where('key', 'like', `${split.from}.%`).del();
  }
}

/** Back to one key per screen: a role gets the widest scope it had on any of the tabs / pages. */
export async function down(knex: Knex): Promise<void> {
  const RANK = ['own', 'direct_reports', 'all_reports', 'department', 'company', 'all'];
  for (const split of SPLITS) {
    const [module, feature] = split.from.split('.') as [string, string];
    for (const action of ACTIONS) {
      const [old] = await knex('permissions').insert({ key: `${split.from}.${action}`, module, feature, action, label: feature })
        .onConflict('key').merge(['label']).returning('id');
      const keys = split.to.map(([currentFeature]) => `${split.module}.${currentFeature}.${action}`);
      const grants: { role_id: number; scope: string }[] = await knex('role_permissions as rp').join('permissions as p', 'p.id', 'rp.permission_id')
        .whereIn('p.key', keys).select('rp.role_id', 'rp.scope');
      const widest = new Map<number, string>();
      for (const grant of grants) if (RANK.indexOf(grant.scope) > RANK.indexOf(widest.get(grant.role_id) ?? 'own') || !widest.has(grant.role_id)) widest.set(grant.role_id, grant.scope);
      if (widest.size) await knex('role_permissions').insert([...widest].map(([role_id, scope]) => ({ role_id, permission_id: (old as { id: number }).id, scope }))).onConflict(['role_id', 'permission_id']).ignore();
      await knex('permissions').whereIn('key', keys).del();
    }
  }
}
