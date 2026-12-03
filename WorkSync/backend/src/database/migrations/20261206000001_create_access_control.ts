import type { Knex } from 'knex';

const SCOPES = "'own','direct_reports','all_reports','department','company','all'";

/**
 * Role-based access control + account security.
 *  roles (with inheritance) → role_permissions (with scope) / role_field_access; users ↔ user_roles;
 *  users get a link to their employee, lockout and session-version columns; audit_log records sensitive actions.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('roles', (t) => {
    t.increments('id').primary();
    t.string('key', 50).notNullable().unique();
    t.string('name', 100).notNullable();
    t.string('description', 255);
    t.integer('parent_role_id').references('id').inTable('roles').onDelete('RESTRICT');
    t.string('auto_rule', 30);
    t.boolean('grants_all').notNullable().defaultTo(false);
    t.boolean('is_system').notNullable().defaultTo(false);
    t.timestamps(true, true);
  });
  await knex.raw(`
    alter table roles
      add constraint roles_key_format check (key ~ '^[a-z][a-z0-9_]{1,49}$'),
      add constraint roles_auto_rule_check check (auto_rule is null or auto_rule in ('all_users','has_direct_reports')),
      add constraint roles_not_own_parent check (parent_role_id is null or parent_role_id <> id);
    create unique index roles_name_lower_unique on roles (lower(name));
  `);

  await knex.schema.createTable('permissions', (t) => {
    t.increments('id').primary();
    t.string('key', 100).notNullable().unique();
    t.string('module', 50).notNullable();
    t.string('feature', 50).notNullable();
    t.string('action', 30).notNullable();
    t.string('label', 100).notNullable();
  });
  await knex.raw("alter table permissions add constraint permissions_key_format check (key ~ '^[a-z_]+\\.[a-z_]+\\.[a-z_]+$')");

  await knex.schema.createTable('role_permissions', (t) => {
    t.integer('role_id').notNullable().references('id').inTable('roles').onDelete('CASCADE');
    t.integer('permission_id').notNullable().references('id').inTable('permissions').onDelete('CASCADE');
    t.string('scope', 20).notNullable();
    t.primary(['role_id', 'permission_id']);
  });
  await knex.raw(`alter table role_permissions add constraint role_permissions_scope_check check (scope in (${SCOPES}))`);

  await knex.schema.createTable('role_field_access', (t) => {
    t.integer('role_id').notNullable().references('id').inTable('roles').onDelete('CASCADE');
    t.string('field_group', 20).notNullable();
    t.string('access', 10).notNullable();
    t.primary(['role_id', 'field_group']);
  });
  await knex.raw(`
    alter table role_field_access
      add constraint role_field_access_group_check check (field_group in ('personal','sensitive')),
      add constraint role_field_access_access_check check (access in ('hidden','view','edit'));
  `);

  await knex.schema.alterTable('users', (t) => {
    t.integer('employee_id').unique().references('id').inTable('employees').onDelete('CASCADE');
    t.boolean('must_change_password').notNullable().defaultTo(false);
    t.timestamp('temp_password_expires_at', { useTz: true });
    t.integer('session_version').notNullable().defaultTo(1);
    t.timestamp('password_changed_at', { useTz: true });
    t.integer('failed_logins').notNullable().defaultTo(0);
    t.timestamp('locked_until', { useTz: true });
  });
  await knex.raw(`
    alter table users
      add constraint users_failed_logins_check check (failed_logins >= 0),
      add constraint users_session_version_check check (session_version >= 1),
      add constraint users_username_format check (username ~ '^[A-Za-z0-9._@-]{3,50}$');
    create unique index users_username_lower_unique on users (lower(username));
    create unique index users_email_lower_unique on users (lower(email)) where email is not null;
  `);

  await knex.schema.createTable('user_roles', (t) => {
    t.integer('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
    t.integer('role_id').notNullable().references('id').inTable('roles').onDelete('RESTRICT');
    t.integer('assigned_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamp('assigned_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.primary(['user_id', 'role_id']);
    t.index('role_id');
  });

  await knex.schema.createTable('audit_log', (t) => {
    t.bigIncrements('id').primary();
    t.integer('actor_id').references('id').inTable('users').onDelete('SET NULL');
    t.string('action', 60).notNullable();
    t.string('target_type', 40);
    t.integer('target_id');
    t.jsonb('details');
    t.string('ip', 64);
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.index(['target_type', 'target_id']);
    t.index('created_at');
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
  await knex.schema.alterTable('users', (t) => t.dropColumn('role'));
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('users', (t) => t.string('role', 30).notNullable().defaultTo('employee'));
  await knex.raw(`
    update users set role = 'admin' where id in
      (select ur.user_id from user_roles ur join roles r on r.id = ur.role_id where r.key = 'super_admin')
  `);
  await knex.schema.dropTableIfExists('audit_log');
  await knex.schema.dropTableIfExists('user_roles');
  await knex.raw('drop index if exists users_username_lower_unique; drop index if exists users_email_lower_unique');
  await knex.raw('alter table users drop constraint if exists users_failed_logins_check, drop constraint if exists users_session_version_check, drop constraint if exists users_username_format');
  await knex.schema.alterTable('users', (t) => {
    t.dropColumns('employee_id', 'must_change_password', 'temp_password_expires_at', 'session_version', 'password_changed_at', 'failed_logins', 'locked_until');
  });
  await knex.schema.dropTableIfExists('role_field_access');
  await knex.schema.dropTableIfExists('role_permissions');
  await knex.schema.dropTableIfExists('permissions');
  await knex.schema.dropTableIfExists('roles');
}
