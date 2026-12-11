import type { Knex } from 'knex';

/**
 * More of what a leave type can say about when and by whom it is taken, so a policy like "Menstrual leave: 12 a year, 1 a month, women only" can be set:
 *  - max_days_per_month: the most days of the type in one calendar month (null = no monthly limit);
 *  - allow_half_day: false refuses half days;
 *  - min_notice_days: the leave must be asked for at least this many days before it starts (0 = any time);
 *  - eligible_gender: who may take it (all / female / male);
 *  - min_service_months: how long the employee must have worked before it can start (0 = from the first day);
 *  - attachment_after_days: an attachment is also needed when the request is longer than this (null = only when `require_attachment`).
 * Every column has a default that keeps today's behaviour, so existing types are unchanged.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('leave_types', (table) => {
    table.decimal('max_days_per_month', 4, 1);
    table.boolean('allow_half_day').notNullable().defaultTo(true);
    table.smallint('min_notice_days').notNullable().defaultTo(0);
    table.string('eligible_gender', 10).notNullable().defaultTo('all');
    table.smallint('min_service_months').notNullable().defaultTo(0);
    table.decimal('attachment_after_days', 5, 1);
  });
  await knex.raw(`alter table leave_types add constraint leave_types_eligible_gender_check check (eligible_gender in ('all', 'female', 'male'))`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('alter table leave_types drop constraint if exists leave_types_eligible_gender_check');
  await knex.schema.alterTable('leave_types', (table) => {
    table.dropColumns('max_days_per_month', 'allow_half_day', 'min_notice_days', 'eligible_gender', 'min_service_months', 'attachment_after_days');
  });
}
