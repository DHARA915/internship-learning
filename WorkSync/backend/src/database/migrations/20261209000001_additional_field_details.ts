import type { Knex } from 'knex';

/** Additional info fields: help text shown under the input, an on/off switch and their order on the employee's Additional Info tab. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('employee_additional_fields', (table) => {
    table.string('help_text', 200).nullable();
    table.boolean('is_active').notNullable().defaultTo(true);
    table.integer('sort_order').notNullable().defaultTo(0);
  });
  await knex.raw('alter table employee_additional_fields add constraint employee_additional_fields_sort_order_check check (sort_order between 0 and 999)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('employee_additional_fields', (table) => {
    table.dropChecks(['employee_additional_fields_sort_order_check']);
    table.dropColumns('help_text', 'is_active', 'sort_order');
  });
}
