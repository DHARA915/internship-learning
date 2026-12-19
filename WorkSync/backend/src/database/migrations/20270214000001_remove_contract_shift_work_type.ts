import type { Knex } from 'knex';

/**
 * A contract no longer carries a shift or a work type: both belong to the employee (their work information, requests, rotations and roster), so a copy on the
 * contract could only go stale. Payroll reads the shift of each worked day from the attendance day instead. Work type was never used in any pay calculation.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('employee_contracts', (table) => {
    table.dropColumn('shift_id');
    table.dropColumn('work_type_id');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('employee_contracts', (table) => {
    table.integer('shift_id').references('id').inTable('shifts').onDelete('SET NULL');
    table.integer('work_type_id').references('id').inTable('work_types').onDelete('SET NULL');
  });
  // The old values are gone; the employee's current ones are the nearest truth.
  await knex.raw(`update employee_contracts c set shift_id = w.shift_id, work_type_id = w.work_type_id from employee_work_info w where w.employee_id = c.employee_id`);
}
