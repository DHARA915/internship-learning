import type { Knex } from 'knex';

/**
 * Employee → Work Schedules.
 *  - Rotating Shift Assign / Rotating Work Type Assign: an employee follows a rotation (a named, ordered list of shifts or
 *    work types from Configuration), moving to the next step every N days (`after`), on a weekday (`weekend`) or on a
 *    day of the month (`monthly`). Current / next step and the next switch date are worked out from these columns (see
 *    utils/rotation.ts), so they never go stale; a job copies today's step into the employee's work info.
 *    Archiving sets is_active = false (and archived_on); only one active assignment per employee.
 *  - Shift Roster: one row per employee and day that overrides the shift for that day (shift_id null = day off).
 */
const KINDS = [
  { table: 'rotating_shift_assigns', rotation: 'rotating_shifts' },
  { table: 'rotating_work_type_assigns', rotation: 'rotating_work_types' },
] as const;

export async function up(knex: Knex): Promise<void> {
  for (const { table, rotation } of KINDS) {
    await knex.schema.createTable(table, (t) => {
      t.increments('id').primary();
      t.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE').index();
      t.integer('rotation_id').notNullable().references('id').inTable(rotation).onDelete('RESTRICT').index();
      t.date('start_date').notNullable();
      t.string('based_on', 10).notNullable();
      // after: switch every N days. weekend: weekday name. monthly: day of the month (1-31) or 'last'.
      t.smallint('rotate_after_days');
      t.string('rotate_every', 10);
      t.boolean('is_active').notNullable().defaultTo(true).index();
      t.date('archived_on');
      t.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
      t.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
      t.timestamps(true, true);
    });
    await knex.raw(`
      alter table ?? add constraint ?? check (based_on in ('after', 'weekend', 'monthly'));
      alter table ?? add constraint ?? check (
        (based_on = 'after' and rotate_after_days between 1 and 365 and rotate_every is null)
        or (based_on = 'weekend' and rotate_after_days is null and rotate_every in ('monday','tuesday','wednesday','thursday','friday','saturday','sunday'))
        or (based_on = 'monthly' and rotate_after_days is null and rotate_every ~ '^([1-9]|[12][0-9]|3[01]|last)$'));
      create unique index ?? on ?? (employee_id) where is_active;
    `, [table, `${table}_based_on_valid`, table, `${table}_rule_valid`, `${table}_one_active`, table]);
  }

  await knex.schema.createTable('shift_roster_entries', (t) => {
    t.increments('id').primary();
    t.integer('employee_id').notNullable().references('id').inTable('employees').onDelete('CASCADE');
    t.date('roster_date').notNullable();
    // null = day off.
    t.integer('shift_id').references('id').inTable('shifts').onDelete('CASCADE');
    t.integer('created_by').references('id').inTable('users').onDelete('SET NULL');
    t.integer('updated_by').references('id').inTable('users').onDelete('SET NULL');
    t.timestamps(true, true);
    t.unique(['employee_id', 'roster_date'], { indexName: 'shift_roster_entries_employee_date_unique' });
    t.index('roster_date');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('shift_roster_entries');
  for (const { table } of [...KINDS].reverse()) await knex.schema.dropTableIfExists(table);
}
