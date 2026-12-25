import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw('create sequence if not exists expense_claim_no_seq start 1');

  await knex.schema.createTable('expense_claims', (table) => {
    table.increments('id').primary();
    table.string('claim_no', 20).notNullable().unique()
      .defaultTo(knex.raw(`'EXP-' || lpad(nextval('expense_claim_no_seq')::text, 6, '0')`));
    table.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('RESTRICT');
    table.string('title', 150).notNullable();
    table.string('description', 1000);
    table.decimal('total_amount', 12, 2).notNullable().defaultTo(0);
    table.string('currency', 3).notNullable().defaultTo('INR');
    table.timestamp('submitted_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.integer('decided_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('decided_at', { useTz: true });
    table.integer('paid_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamp('paid_at', { useTz: true });
    table.string('payment_reference', 100);
    table.string('payment_note', 500);
    table.string('status', 10).notNullable().defaultTo('pending');
    table.timestamps(true, true); // created_at, updated_at
    table.index(['employee_id', 'status']);
    table.index(['status', 'submitted_at']);
  });
  await knex.raw(`alter table expense_claims add constraint expense_claims_status_check check (status in ('pending', 'approved', 'rejected', 'canceled', 'paid'))`);
  await knex.raw('alter table expense_claims add constraint expense_claims_total_check check (total_amount >= 0)');
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('expense_claims');
  await knex.raw('drop sequence if exists expense_claim_no_seq');
}