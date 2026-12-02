import type { Knex } from 'knex';

const LOOKUPS = ['companies', 'departments', 'work_types', 'employee_types', 'shifts', 'employee_tags'] as const;

/** Employee module: lookup tables, employees, work info, bank details, tags. */
export async function up(knex: Knex): Promise<void> {
  for (const table of LOOKUPS) {
    await knex.schema.createTable(table, (t) => {
      t.increments('id').primary();
      t.string('name', 100).notNullable().unique();
      t.timestamps(true, true);
    });
  }

  await knex.schema.createTable('job_positions', (t) => {
    t.increments('id').primary();
    t.string('name', 100).notNullable();
    t.integer('department_id').references('id').inTable('departments').onDelete('SET NULL');
    t.unique(['name', 'department_id']);
    t.timestamps(true, true);
  });

  await knex.schema.createTable('job_roles', (t) => {
    t.increments('id').primary();
    t.string('name', 100).notNullable();
    t.integer('job_position_id').references('id').inTable('job_positions').onDelete('CASCADE');
    t.unique(['name', 'job_position_id']);
    t.timestamps(true, true);
  });

  await knex.schema.createTable('employees', (t) => {
    t.increments('id').primary();
    // Basic identity
    t.string('badge_id', 30).unique();
    t.string('first_name', 100).notNullable();
    t.string('last_name', 100);
    t.string('email', 150).unique();
    t.string('phone', 30);
    t.string('gender', 20);
    // Contact & address
    t.text('address');
    t.string('country', 100);
    t.string('state', 100);
    t.string('city', 100);
    t.string('zip', 20);
    // Personal details
    t.date('dob');
    t.string('qualification', 150);
    t.integer('experience');
    t.string('marital_status', 20);
    t.integer('children');
    // Emergency contact
    t.string('emergency_contact', 30);
    t.string('emergency_contact_name', 150);
    t.string('emergency_contact_relation', 50);
    t.boolean('is_active').notNullable().defaultTo(true);
    t.timestamps(true, true);
    t.index(['first_name', 'last_name']);
  });

  await knex.schema.createTable('employee_work_info', (t) => {
    t.integer('employee_id').primary().references('id').inTable('employees').onDelete('CASCADE');
    t.integer('department_id').references('id').inTable('departments').onDelete('SET NULL');
    t.integer('job_position_id').references('id').inTable('job_positions').onDelete('SET NULL');
    t.integer('job_role_id').references('id').inTable('job_roles').onDelete('SET NULL');
    t.integer('work_type_id').references('id').inTable('work_types').onDelete('SET NULL');
    t.integer('employee_type_id').references('id').inTable('employee_types').onDelete('SET NULL');
    t.integer('shift_id').references('id').inTable('shifts').onDelete('SET NULL');
    t.integer('company_id').references('id').inTable('companies').onDelete('SET NULL');
    t.integer('reporting_manager_id').references('id').inTable('employees').onDelete('SET NULL');
    t.string('location', 150);
    t.string('email', 150); // work email
    t.string('mobile', 30); // work phone
    t.date('date_joining');
    t.date('contract_end_date');
    t.timestamps(true, true);
    for (const c of ['department_id', 'job_position_id', 'shift_id', 'reporting_manager_id']) t.index(c);
  });

  await knex.schema.createTable('employee_work_info_tags', (t) => {
    t.integer('employee_id').references('id').inTable('employees').onDelete('CASCADE');
    t.integer('tag_id').references('id').inTable('employee_tags').onDelete('CASCADE');
    t.primary(['employee_id', 'tag_id']);
  });

  await knex.schema.createTable('employee_bank_details', (t) => {
    t.integer('employee_id').primary().references('id').inTable('employees').onDelete('CASCADE');
    t.string('bank_name', 150).notNullable();
    t.string('account_number', 50).notNullable();
    t.string('branch', 150).notNullable();
    t.string('bank_code_1', 50).notNullable();
    t.string('bank_code_2', 50);
    t.text('address').notNullable();
    t.string('country', 100);
    t.string('state', 100);
    t.string('city', 100);
    t.timestamps(true, true);
  });
}

export async function down(knex: Knex): Promise<void> {
  for (const t of ['employee_bank_details', 'employee_work_info_tags', 'employee_work_info', 'employees', 'job_roles', 'job_positions', ...LOOKUPS.slice().reverse()]) {
    await knex.schema.dropTableIfExists(t);
  }
}
