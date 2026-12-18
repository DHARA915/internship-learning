import type { Knex } from 'knex';

/**
 * Payroll → Payslips: one payslip per employee and month, a frozen copy of what was worked out (who, which contract and structure, days, amounts), so later
 * changes to a contract, structure or attendance never alter a payslip that was already made. Lines are the rows shown on it (earnings and deductions).
 * Workflow: draft (can be made again or deleted) → confirmed (HR manager / Admin) → paid (with the date it was paid).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('payslips', (table) => {
    table.increments('id').primary();
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('RESTRICT');
    table.integer('contract_id').references('id').inTable('employee_contracts').onDelete('SET NULL');
    table.string('contract_name', 150).notNullable();
    table.string('structure_name', 100);
    table.string('employee_name', 200).notNullable();
    table.string('badge_id', 50);
    table.string('department', 150);
    table.string('job_position', 150);
    table.date('period_start').notNullable();
    table.date('period_end').notNullable();
    table.string('status', 12).notNullable().defaultTo('draft');
    table.date('paid_on');
    table.integer('calendar_days').notNullable();
    table.integer('working_days').notNullable();
    table.decimal('not_employed_days', 5, 2).notNullable().defaultTo(0);
    table.decimal('unpaid_leave_days', 5, 2).notNullable().defaultTo(0);
    table.decimal('absent_days', 5, 2).notNullable().defaultTo(0);
    table.decimal('loss_of_pay_days', 5, 2).notNullable().defaultTo(0);
    table.decimal('paid_days', 5, 2).notNullable();
    table.integer('overtime_minutes').notNullable().defaultTo(0);
    table.decimal('basic', 12, 2).notNullable();
    table.decimal('allowances', 12, 2).notNullable();
    table.decimal('overtime_amount', 12, 2).notNullable();
    table.decimal('gross', 12, 2).notNullable();
    table.decimal('loss_of_pay_amount', 12, 2).notNullable();
    table.decimal('deductions', 12, 2).notNullable();
    table.decimal('net', 12, 2).notNullable();
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.integer('confirmed_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('confirmed_at', { useTz: true });
    table.integer('paid_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('generated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamps(true, true);
    table.unique(['employee_id', 'period_start'], { indexName: 'payslips_employee_month_unique' });
    table.index('period_start');
    table.index('status');
  });
  await knex.raw(`
    alter table payslips add constraint payslips_status_valid check (status in ('draft', 'confirmed', 'paid'));
    alter table payslips add constraint payslips_period_valid check (period_end >= period_start);
    alter table payslips add constraint payslips_paid_has_date check ((status = 'paid') = (paid_on is not null));
    alter table payslips add constraint payslips_days_valid check (calendar_days > 0 and working_days >= 0 and not_employed_days >= 0 and unpaid_leave_days >= 0 and absent_days >= 0 and loss_of_pay_days >= 0 and paid_days >= 0 and overtime_minutes >= 0);
    alter table payslips add constraint payslips_amounts_valid check (basic >= 0 and allowances >= 0 and overtime_amount >= 0 and gross >= 0 and loss_of_pay_amount >= 0 and deductions >= 0);
  `);

  await knex.schema.createTable('payslip_lines', (table) => {
    table.increments('id').primary();
    table.integer('payslip_id').notNullable().references('id').inTable('payslips').onDelete('CASCADE');
    table.integer('sort_order').notNullable();
    table.string('kind', 10).notNullable();
    table.string('source', 12).notNullable();
    table.string('name', 150).notNullable();
    table.string('rule_text', 255).notNullable();
    table.decimal('amount', 12, 2).notNullable();
    table.index('payslip_id');
  });
  await knex.raw(`
    alter table payslip_lines add constraint payslip_lines_kind_valid check (kind in ('earning', 'deduction'));
    alter table payslip_lines add constraint payslip_lines_source_valid check (source in ('basic', 'component', 'overtime', 'loss_of_pay'));
    alter table payslip_lines add constraint payslip_lines_amount_valid check (amount >= 0);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('payslip_lines');
  await knex.schema.dropTableIfExists('payslips');
}
