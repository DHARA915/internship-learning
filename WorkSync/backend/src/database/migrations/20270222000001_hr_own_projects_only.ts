import type { Knex } from 'knex';

/** Both together: the HR manager's role is built on the HR executive's, so what one still saw company-wide the other would too. */
const ROLES = ['hr_executive', 'hr_manager'];
/** What HR saw company-wide until now; creating, editing and deleting were already limited to their own projects. */
const KEYS = ['project.dashboard.view', 'project.project.view', 'project.task.view', 'project.milestone.view', 'project.timesheet.view'];

/**
 * HR works in the Project module like a reporting manager: only the projects they manage or were added to, with the Team tabs for the ones they manage. The access
 * seeder never rescopes a key a role already holds, so an existing database needs this. A scope someone changed by hand to something other than "all" is left alone,
 * and on a database with no roles yet (a fresh install) it does nothing: the seeder writes the defaults.
 */
async function rescope(knex: Knex, from: string, to: string): Promise<void> {
  await knex('role_permissions').where({ scope: from })
    .whereIn('role_id', knex('roles').whereIn('key', ROLES).select('id')).whereIn('permission_id', knex('permissions').whereIn('key', KEYS).select('id')).update({ scope: to });
}

export const up = (knex: Knex): Promise<void> => rescope(knex, 'all', 'own');

export const down = (knex: Knex): Promise<void> => rescope(knex, 'own', 'all');
