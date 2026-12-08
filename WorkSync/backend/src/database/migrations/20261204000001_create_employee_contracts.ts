import type { Knex } from 'knex';

/** Payroll contracts: wage details for an employee. At most one "active" contract per employee. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('employee_contracts', (table) => {
    table.increments('id').primary();
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE');
    table.string('contract_name', 150).notNullable();
    table.string('contract_status', 20).notNullable().defaultTo('draft');
    table.date('contract_start_date').notNullable();
    table.date('contract_end_date');
    table.string('wage_type', 20).notNullable().defaultTo('monthly');
    table.string('pay_frequency', 20).notNullable().defaultTo('monthly');
    table.decimal('wage', 12, 2).notNullable().defaultTo(0);
    table.decimal('hourly_wage', 12, 2);
    table.decimal('monthly_ctc', 12, 2);
    table.string('filing_status', 100);
    table.string('salary_structure', 50);
    table.integer('department_id').references('id').inTable('departments').onDelete('SET NULL');
    table.integer('job_position_id').references('id').inTable('job_positions').onDelete('SET NULL');
    table.integer('job_role_id').references('id').inTable('job_roles').onDelete('SET NULL');
    table.integer('shift_id').references('id').inTable('shifts').onDelete('SET NULL');
    table.integer('work_type_id').references('id').inTable('work_types').onDelete('SET NULL');
    table.string('contract_document', 255);
    table.boolean('deduct_leave_from_basic_pay').notNullable().defaultTo(true);
    table.boolean('calculate_daily_leave_amount').notNullable().defaultTo(true);
    table.decimal('deduction_for_one_leave_amount', 12, 2).notNullable().defaultTo(0);
    table.string('daily_leave_amount_base', 20).notNullable().defaultTo('basic_pay');
    table.boolean('loss_of_pay_is_pretax').notNullable().defaultTo(true);
    table.string('daily_leave_amount_divisor', 20).notNullable().defaultTo('working_days');
    table.text('note');
    table.timestamps(true, true);
    table.index(['employee_id']);
  });
  await knex.raw("CREATE UNIQUE INDEX employee_contracts_one_active ON employee_contracts (employee_id) WHERE contract_status = 'active'");
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('employee_contracts');
}
