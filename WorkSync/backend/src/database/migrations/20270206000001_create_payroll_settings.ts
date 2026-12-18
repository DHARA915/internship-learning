import type { Knex } from 'knex';

/**
 * Payroll → Configuration → Settings: company-wide payroll choices, kept in one row (id is always 1).
 * `overtime_multiplier` is what approved overtime hours are multiplied by on top of the hourly rate (1.5 = time and a half).
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('payroll_settings', (table) => {
    table.integer('id').primary();
    table.decimal('overtime_multiplier', 4, 2).notNullable().defaultTo(1.5);
    table.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
  await knex.raw('alter table payroll_settings add constraint payroll_settings_single_row check (id = 1)');
  await knex.raw('alter table payroll_settings add constraint payroll_settings_overtime_multiplier_range check (overtime_multiplier between 1 and 5)');
  await knex('payroll_settings').insert({ id: 1 });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('payroll_settings');
}
