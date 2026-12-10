import type { Knex } from 'knex';

/**
 * Overtime is "requested" / "approved" only through an Attendance Request. Earlier builds marked a day "requested" or "approved"
 * on their own (at check-out and in the demo data), so a day could say "Overtime Requested" while no manager had a request to decide.
 * Those marks have no request behind them, so they go back to "none"; the overtime hours worked stay as they are.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    update attendances t set ot_status = 'none', approved_overtime_minutes = 0, updated_at = now()
    where t.ot_status in ('pending', 'approved', 'rejected')
      and not exists (select 1 from attendance_requests r where r.kind = 'overtime' and r.employee_id = t.employee_id and r.attendance_date = t.attendance_date)
  `);
}

export async function down(): Promise<void> {
  // The cleared marks had no request behind them; there is nothing to restore.
}
