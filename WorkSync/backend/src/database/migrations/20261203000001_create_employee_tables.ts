import type { Knex } from 'knex';

const LOOKUPS = ['companies', 'departments', 'work_types', 'employee_types', 'shifts', 'employee_tags'] as const;

/** Employee module: lookup tables, employees, work info, bank details, tags. */
export async function up(knex: Knex): Promise<void> {
  for (const table of LOOKUPS) {
    await knex.schema.createTable(table, (currentTable) => {
      currentTable.increments('id').primary();
      currentTable.string('name', 100).notNullable().unique();
      currentTable.timestamps(true, true);
    });
  }

  await knex.schema.createTable('job_positions', (table) => {
    table.increments('id').primary();
    table.string('name', 100).notNullable();
    table.integer('department_id').references('id').inTable('departments').onDelete('SET NULL');
    table.unique(['name', 'department_id']);
    table.timestamps(true, true);
  });

  await knex.schema.createTable('job_roles', (table) => {
    table.increments('id').primary();
    table.string('name', 100).notNullable();
    table.integer('job_position_id').references('id').inTable('job_positions').onDelete('CASCADE');
    table.unique(['name', 'job_position_id']);
    table.timestamps(true, true);
  });

  await knex.schema.createTable('employees', (table) => {
    table.increments('id').primary();
    // Basic identity
    table.string('badge_id', 30).unique();
    table.string('first_name', 100).notNullable();
    table.string('last_name', 100);
    table.string('email', 150).unique();
    table.string('phone', 30);
    table.string('gender', 20);
    // Contact & address
    table.text('address');
    table.string('country', 100);
    table.string('state', 100);
    table.string('city', 100);
    table.string('zip', 20);
    // Personal details
    table.date('dob');
    table.string('qualification', 150);
    table.integer('experience');
    table.string('marital_status', 20);
    table.integer('children');
    // Emergency contact
    table.string('emergency_contact', 30);
    table.string('emergency_contact_name', 150);
    table.string('emergency_contact_relation', 50);
    table.boolean('is_active').notNullable().defaultTo(true);
    table.timestamps(true, true);
    table.index(['first_name', 'last_name']);
  });

  await knex.schema.createTable('employee_work_info', (table) => {
    table.integer('employee_id').primary().references('id').inTable('employees').onDelete('CASCADE');
    table.integer('department_id').references('id').inTable('departments').onDelete('SET NULL');
    table.integer('job_position_id').references('id').inTable('job_positions').onDelete('SET NULL');
    table.integer('job_role_id').references('id').inTable('job_roles').onDelete('SET NULL');
    table.integer('work_type_id').references('id').inTable('work_types').onDelete('SET NULL');
    table.integer('employee_type_id').references('id').inTable('employee_types').onDelete('SET NULL');
    table.integer('shift_id').references('id').inTable('shifts').onDelete('SET NULL');
    table.integer('company_id').references('id').inTable('companies').onDelete('SET NULL');
    table.integer('reporting_manager_id').references('id').inTable('employees').onDelete('SET NULL');
    table.string('location', 150);
    table.string('email', 150); // work email
    table.string('mobile', 30); // work phone
    table.date('date_joining');
    table.date('contract_end_date');
    table.timestamps(true, true);
    for (const column of ['department_id', 'job_position_id', 'shift_id', 'reporting_manager_id']) table.index(column);
  });

  await knex.schema.createTable('employee_work_info_tags', (table) => {
    table.integer('employee_id').references('id').inTable('employees').onDelete('CASCADE');
    table.integer('tag_id').references('id').inTable('employee_tags').onDelete('CASCADE');
    table.primary(['employee_id', 'tag_id']);
  });

  await knex.schema.createTable('employee_bank_details', (table) => {
    table.integer('employee_id').primary().references('id').inTable('employees').onDelete('CASCADE');
    table.string('bank_name', 150).notNullable();
    table.string('account_number', 50).notNullable();
    table.string('branch', 150).notNullable();
    table.string('bank_code_1', 50).notNullable();
    table.string('bank_code_2', 50);
    table.text('address').notNullable();
    table.string('country', 100);
    table.string('state', 100);
    table.string('city', 100);
    table.timestamps(true, true);
  });
}

export async function down(knex: Knex): Promise<void> {
  for (const table of ['employee_bank_details', 'employee_work_info_tags', 'employee_work_info', 'employees', 'job_roles', 'job_positions', ...LOOKUPS.slice().reverse()]) {
    await knex.schema.dropTableIfExists(table);
  }
}
