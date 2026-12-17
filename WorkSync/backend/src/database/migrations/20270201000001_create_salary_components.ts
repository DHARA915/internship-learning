import type { Knex } from 'knex';

/**
 * Payroll → Configuration: the allowances (added to pay) and deductions (taken from pay) a salary structure is made of.
 * `calc_type` says how the amount is worked out: a fixed amount, or a percent of the month's basic pay.
 * The name is unique within its kind (capitals ignored); an inactive (archived) row stays for history but is not offered for new structures.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('salary_components', (table) => {
    table.increments('id').primary();
    table.string('name', 100).notNullable();
    table.string('kind', 20).notNullable();
    table.string('calc_type', 20).notNullable();
    table.decimal('value', 12, 2).notNullable();
    table.string('description', 255);
    table.boolean('is_active').notNullable().defaultTo(true);
    table.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
  await knex.raw("alter table salary_components add constraint salary_components_kind_check check (kind in ('allowance', 'deduction'))");
  await knex.raw("alter table salary_components add constraint salary_components_calc_type_check check (calc_type in ('fixed', 'percent_of_basic'))");
  await knex.raw("alter table salary_components add constraint salary_components_value_check check (value >= 0 and (calc_type = 'fixed' or (value > 0 and value <= 100)))");
  await knex.raw('create unique index salary_components_kind_name_unique on salary_components (kind, lower(name))');
  await knex.raw('create index salary_components_kind_active_index on salary_components (kind, is_active)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('salary_components');
}
