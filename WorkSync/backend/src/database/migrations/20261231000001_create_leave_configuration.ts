import type { Knex } from 'knex';

/**
 * Leave configuration (the part every later leave page relies on):
 *
 *  - leave_types: what an employee can take (name, paid or unpaid, yearly days, approval / attachment rules, whether weekly offs and
 *    holidays count, the longest single request, when the balance resets, what carries forward).
 *  - holidays (+ holiday_audiences): public holidays. A holiday is for everyone, or only for chosen departments, job positions or employees.
 *    A recurring holiday repeats every year on the same dates.
 *  - company_leaves: the company's weekly offs, by weekday, every week or only the 1st to 5th such weekday of the month.
 *  - restricted_periods (+ links): dates when leave cannot be taken, for everyone or for chosen departments / job positions;
 *    chosen leave types stay allowed (for example sick leave).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('leave_types', (table) => {
    table.increments('id').primary();
    table.string('name', 100).notNullable();
    table.string('payment', 10).notNullable().defaultTo('paid');
    table.decimal('total_days', 5, 1).notNullable().defaultTo(0);
    table.boolean('require_approval').notNullable().defaultTo(true);
    table.boolean('require_attachment').notNullable().defaultTo(false);
    table.boolean('exclude_company_leaves').notNullable().defaultTo(true);
    table.boolean('exclude_holidays').notNullable().defaultTo(true);
    table.decimal('max_days_per_request', 5, 1);
    table.string('reset_period', 10).notNullable().defaultTo('yearly');
    table.smallint('reset_month');
    table.smallint('reset_day');
    table.string('carryforward', 12).notNullable().defaultTo('none');
    table.decimal('carryforward_max', 5, 1);
    table.smallint('carryforward_expire_months');
    table.string('description', 500);
    table.boolean('is_active').notNullable().defaultTo(true);
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw('create unique index leave_types_name_unique on leave_types (lower(name))');
  await knex.raw(`alter table leave_types add constraint leave_types_payment_check check (payment in ('paid', 'unpaid'))`);
  await knex.raw(`alter table leave_types add constraint leave_types_reset_check check (reset_period in ('none', 'monthly', 'yearly'))`);
  await knex.raw(`alter table leave_types add constraint leave_types_carryforward_check check (carryforward in ('none', 'carry', 'carry_expire'))`);

  await knex.schema.createTable('holidays', (table) => {
    table.increments('id').primary();
    table.string('name', 150).notNullable();
    table.date('start_date').notNullable();
    table.date('end_date').notNullable();
    table.boolean('is_recurring').notNullable().defaultTo(false);
    table.boolean('is_for_all').notNullable().defaultTo(true);
    table.integer('company_id').references('id').inTable('companies').onDelete('SET NULL');
    table.string('description', 500);
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
    table.index(['start_date', 'end_date']);
  });
  await knex.raw('alter table holidays add constraint holidays_dates_check check (end_date >= start_date)');
  await knex.schema.createTable('holiday_audiences', (table) => {
    table.increments('id').primary();
    table.integer('holiday_id').notNullable().references('id').inTable('holidays').onDelete('CASCADE');
    table.integer('department_id').references('id').inTable('departments').onDelete('CASCADE');
    table.integer('job_position_id').references('id').inTable('job_positions').onDelete('CASCADE');
    table.integer('employee_id').references('id').inTable('employees').onDelete('CASCADE');
    table.index('holiday_id');
  });
  await knex.raw('alter table holiday_audiences add constraint holiday_audiences_one_target check (num_nonnulls(department_id, job_position_id, employee_id) = 1)');

  await knex.schema.createTable('company_leaves', (table) => {
    table.increments('id').primary();
    // ISO weekday: 1 = Monday ... 7 = Sunday. week_of_month empty = every week; 1 to 5 = only that occurrence in the month.
    table.smallint('weekday').notNullable();
    table.smallint('week_of_month');
    table.integer('company_id').references('id').inTable('companies').onDelete('SET NULL');
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw('alter table company_leaves add constraint company_leaves_weekday_check check (weekday between 1 and 7)');
  await knex.raw('alter table company_leaves add constraint company_leaves_week_check check (week_of_month is null or week_of_month between 1 and 5)');
  await knex.raw('create unique index company_leaves_rule_unique on company_leaves (weekday, coalesce(week_of_month, 0), coalesce(company_id, 0))');

  await knex.schema.createTable('restricted_periods', (table) => {
    table.increments('id').primary();
    table.string('title', 150).notNullable();
    table.date('start_date').notNullable();
    table.date('end_date').notNullable();
    table.string('description', 500);
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
    table.index(['start_date', 'end_date']);
  });
  await knex.raw('alter table restricted_periods add constraint restricted_periods_dates_check check (end_date >= start_date)');
  await knex.schema.createTable('restricted_period_departments', (table) => {
    table.integer('period_id').notNullable().references('id').inTable('restricted_periods').onDelete('CASCADE');
    table.integer('department_id').notNullable().references('id').inTable('departments').onDelete('CASCADE');
    table.primary(['period_id', 'department_id']);
  });
  await knex.schema.createTable('restricted_period_job_positions', (table) => {
    table.integer('period_id').notNullable().references('id').inTable('restricted_periods').onDelete('CASCADE');
    table.integer('job_position_id').notNullable().references('id').inTable('job_positions').onDelete('CASCADE');
    table.primary(['period_id', 'job_position_id']);
  });
  await knex.schema.createTable('restricted_period_leave_types', (table) => {
    table.integer('period_id').notNullable().references('id').inTable('restricted_periods').onDelete('CASCADE');
    table.integer('leave_type_id').notNullable().references('id').inTable('leave_types').onDelete('CASCADE');
    table.primary(['period_id', 'leave_type_id']);
  });
}

export async function down(knex: Knex): Promise<void> {
  for (const table of ['restricted_period_leave_types', 'restricted_period_job_positions', 'restricted_period_departments', 'restricted_periods', 'company_leaves', 'holiday_audiences', 'holidays', 'leave_types']) {
    await knex.schema.dropTableIfExists(table);
  }
}
