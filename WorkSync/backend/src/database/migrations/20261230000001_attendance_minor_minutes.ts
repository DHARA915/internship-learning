import type { Knex } from 'knex';

/**
 * A few minutes either way is on time: late, early out and short by 10 minutes or fewer are not counted any more (the engine does the same
 * for new days). Days saved earlier are cleared of those small figures; the hourly sweep then confirms the ones that are now clean.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    update attendances set late_minutes = 0 where late_minutes between 1 and 10 and clock_status <> 'working';
    update attendances set early_out_minutes = 0 where early_out_minutes between 1 and 10 and clock_status <> 'working';
    update attendances set short_minutes = 0 where short_minutes between 1 and 10 and clock_status <> 'working';
  `);
}

export async function down(): Promise<void> {
  // The small figures that were cleared cannot be recovered, and are not meant to be.
}
