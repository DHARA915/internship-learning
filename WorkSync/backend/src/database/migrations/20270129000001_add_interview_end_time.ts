import type { Knex } from 'knex';

/** Recruitment → Interviews: an interview now has an end time as well as a start, so panel members' availability can be checked for overlaps. */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('interviews', (table) => { table.timestamp('ends_at'); });
  // Interviews made before this had no length: give each one an hour so none is left without an end.
  await knex.raw("update interviews set ends_at = scheduled_at + interval '1 hour' where ends_at is null");
  await knex.raw('alter table interviews alter column ends_at set not null');
  await knex.raw('alter table interviews add constraint interviews_end_after_start check (ends_at > scheduled_at)');
  await knex.schema.alterTable('interviews', (table) => { table.index(['scheduled_at', 'ends_at']); });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('interviews', (table) => { table.dropIndex(['scheduled_at', 'ends_at']); });
  await knex.raw('alter table interviews drop constraint if exists interviews_end_after_start');
  await knex.schema.alterTable('interviews', (table) => { table.dropColumn('ends_at'); });
}
