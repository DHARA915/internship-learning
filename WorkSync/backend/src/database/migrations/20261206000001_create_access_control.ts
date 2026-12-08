import type { Knex } from 'knex';

const SCOPES = "'own','direct_reports','all_reports','department','company','all'";

/**
 * Role-based access control + account security.
 *  roles (with inheritance) → role_permissions (with scope) / role_field_access; users ↔ user_roles;
 *  users get a link to their employee, lockout and session-version columns; audit_log records sensitive actions.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('roles', (table) => {
    table.increments('id').primary();
    table.string('key', 50).notNullable().unique();
    table.string('name', 100).notNullable();
    table.string('description', 255);
    table.integer('parent_role_id').references('id').inTable('roles').onDelete('RESTRICT');
    table.string('auto_rule', 30);
    table.boolean('grants_all').notNullable().defaultTo(false);
    table.boolean('is_system').notNullable().defaultTo(false);
    table.timestamps(true, true);
  });
  await knex.raw(`
    alter table roles
      add constraint roles_key_format check (key ~ '^[a-z][a-z0-9_]{1,49}$'),
      add constraint roles_auto_rule_check check (auto_rule is null or auto_rule in ('all_users','has_direct_reports')),
      add constraint roles_not_own_parent check (parent_role_id is null or parent_role_id <> id);
    create unique index roles_name_lower_unique on roles (lower(name));
  `);

  await knex.schema.createTable('permissions', (table) => {
    table.increments('id').primary();
    table.string('key', 100).notNullable().unique();
    table.string('module', 50).notNullable();
    table.string('feature', 50).notNullable();
    table.string('action', 30).notNullable();
    table.string('label', 100).notNullable();
  });
  await knex.raw("alter table permissions add constraint permissions_key_format check (key ~ '^[a-z_]+\\.[a-z_]+\\.[a-z_]+$')");

  await knex.schema.createTable('role_permissions', (table) => {
    table.integer('role_id').notNullable().references('id').inTable('roles').onDelete('CASCADE');
    table.integer('permission_id').notNullable().references('id').inTable('permissions').onDelete('CASCADE');
    table.string('scope', 20).notNullable();
    table.primary(['role_id', 'permission_id']);
  });
  await knex.raw(`alter table role_permissions add constraint role_permissions_scope_check check (scope in (${SCOPES}))`);

  await knex.schema.createTable('role_field_access', (table) => {
    table.integer('role_id').notNullable().references('id').inTable('roles').onDelete('CASCADE');
    table.string('field_group', 20).notNullable();
    table.string('access', 10).notNullable();
    table.primary(['role_id', 'field_group']);
  });
  await knex.raw(`
    alter table role_field_access
      add constraint role_field_access_group_check check (field_group in ('personal','sensitive')),
      add constraint role_field_access_access_check check (access in ('hidden','view','edit'));
  `);

  await knex.schema.alterTable('users', (table) => {
    table.integer('employee_id').unique().references('id').inTable('employees').onDelete('CASCADE');
    table.boolean('must_change_password').notNullable().defaultTo(false);
    table.timestamp('temp_password_expires_at', { useTz: true });
    table.integer('session_version').notNullable().defaultTo(1);
    table.timestamp('password_changed_at', { useTz: true });
    table.integer('failed_logins').notNullable().defaultTo(0);
    table.timestamp('locked_until', { useTz: true });
  });
  await knex.raw(`
    alter table users
      add constraint users_failed_logins_check check (failed_logins >= 0),
      add constraint users_session_version_check check (session_version >= 1),
      add constraint users_username_format check (username ~ '^[A-Za-z0-9._@-]{3,50}$');
    create unique index users_username_lower_unique on users (lower(username));
    create unique index users_email_lower_unique on users (lower(email)) where email is not null;
  `);

  await knex.schema.createTable('user_roles', (table) => {
    table.integer('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    table.integer('role_id').notNullable().references('id').inTable('roles').onDelete('RESTRICT');
    table.integer('assigned_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('assigned_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.primary(['user_id', 'role_id']);
    table.index('role_id');
  });

  await knex.schema.createTable('audit_log', (table) => {
    table.bigIncrements('id').primary();
    table.integer('actor_id').references('id').inTable('users').onDelete('SET NULL');
    table.string('action', 60).notNullable();
    table.string('target_type', 40);
    table.integer('target_id');
    table.jsonb('details');
    table.string('ip', 64);
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.index(['target_type', 'target_id']);
    table.index('created_at');
  });

  // System roles exist from the start so existing users can be moved off the old `users.role` column.
  // Their permissions are filled by the access-control seeder.
  await knex('roles').insert([
    { key: 'super_admin', name: 'Super Admin', grants_all: true, is_system: true },
    { key: 'employee', name: 'Employee', auto_rule: 'all_users', is_system: true },
  ]);
  const employee = await knex('roles').where({ key: 'employee' }).first('id');
  await knex('roles').insert([
    { key: 'reporting_manager', name: 'Reporting Manager', parent_role_id: employee.id, auto_rule: 'has_direct_reports', is_system: true },
    { key: 'hr_executive', name: 'HR Executive', parent_role_id: employee.id, is_system: true },
  ]);
  const hrExec = await knex('roles').where({ key: 'hr_executive' }).first('id');
  await knex('roles').insert({ key: 'hr_manager', name: 'HR Manager', parent_role_id: hrExec.id, is_system: true });

  await knex.raw(`
    insert into user_roles (user_id, role_id)
    select u.id, r.id from users u join roles r on r.key = case when u.role = 'admin' then 'super_admin' else 'employee' end
    where r.auto_rule is null
  `);
  await knex.schema.alterTable('users', (table) => table.dropColumn('role'));
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('users', (table) => table.string('role', 30).notNullable().defaultTo('employee'));
  await knex.raw(`
    update users set role = 'admin' where id in
      (select ur.user_id from user_roles ur join roles r on r.id = ur.role_id where r.key = 'super_admin')
  `);
  await knex.schema.dropTableIfExists('audit_log');
  await knex.schema.dropTableIfExists('user_roles');
  await knex.raw('drop index if exists users_username_lower_unique; drop index if exists users_email_lower_unique');
  await knex.raw('alter table users drop constraint if exists users_failed_logins_check, drop constraint if exists users_session_version_check, drop constraint if exists users_username_format');
  await knex.schema.alterTable('users', (table) => {
    table.dropColumns('employee_id', 'must_change_password', 'temp_password_expires_at', 'session_version', 'password_changed_at', 'failed_logins', 'locked_until');
  });
  await knex.schema.dropTableIfExists('role_field_access');
  await knex.schema.dropTableIfExists('role_permissions');
  await knex.schema.dropTableIfExists('permissions');
  await knex.schema.dropTableIfExists('roles');
}
