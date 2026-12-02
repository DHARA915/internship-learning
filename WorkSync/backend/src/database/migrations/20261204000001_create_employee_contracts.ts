import type { Knex } from 'knex';

/** Payroll contracts: wage details for an employee. At most one "active" contract per employee. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('employee_contracts', (t) => {
    t.increments('id').primary();
    t.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE');
    t.string('contract_name', 150).notNullable();
    t.string('contract_status', 20).notNullable().defaultTo('draft');
    t.date('contract_start_date').notNullable();
    t.date('contract_end_date');
    t.string('wage_type', 20).notNullable().defaultTo('monthly');
    t.string('pay_frequency', 20).notNullable().defaultTo('monthly');
    t.decimal('wage', 12, 2).notNullable().defaultTo(0);
    t.decimal('hourly_wage', 12, 2);
    t.decimal('monthly_ctc', 12, 2);
    t.string('filing_status', 100);
    t.string('salary_structure', 50);
    t.integer('department_id').references('id').inTable('departments').onDelete('SET NULL');
    t.integer('job_position_id').references('id').inTable('job_positions').onDelete('SET NULL');
    t.integer('job_role_id').references('id').inTable('job_roles').onDelete('SET NULL');
    t.integer('shift_id').references('id').inTable('shifts').onDelete('SET NULL');
    t.integer('work_type_id').references('id').inTable('work_types').onDelete('SET NULL');
    t.string('contract_document', 255);
    t.boolean('deduct_leave_from_basic_pay').notNullable().defaultTo(true);
    t.boolean('calculate_daily_leave_amount').notNullable().defaultTo(true);
    t.decimal('deduction_for_one_leave_amount', 12, 2).notNullable().defaultTo(0);
    t.string('daily_leave_amount_base', 20).notNullable().defaultTo('basic_pay');
    t.boolean('loss_of_pay_is_pretax').notNullable().defaultTo(true);
    t.string('daily_leave_amount_divisor', 20).notNullable().defaultTo('working_days');
    t.text('note');
    t.timestamps(true, true);
    t.index(['employee_id']);
  });
  await knex.raw("CREATE UNIQUE INDEX employee_contracts_one_active ON employee_contracts (employee_id) WHERE contract_status = 'active'");
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('employee_contracts');
}
