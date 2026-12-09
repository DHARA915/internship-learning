import type { Knex } from 'knex';

/**
 * Overtime only counts from 30 minutes beyond the shift minimum. Days that stored a smaller figure (a few minutes or seconds over) are
 * set to no overtime, and any overtime request still waiting for such a day is removed. Decided requests (approved / rejected) are left as they are.
 * Also drops the "(demo data)" wording the seeder once put into overtime request descriptions.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    delete from attendance_requests r using attendances a
      where r.kind = 'overtime' and r.status = 'requested' and r.employee_id = a.employee_id and r.attendance_date = a.attendance_date
        and a.overtime_minutes between 1 and 29;
    update attendances set overtime_minutes = 0, ot_status = 'none'
      where overtime_minutes between 1 and 29 and ot_status in ('none', 'pending');
    update attendance_requests set description = btrim(replace(description, '(demo data)', ''))
      where description like '%(demo data)%';
    update attendance_requests set decision_reason = btrim(replace(decision_reason, '(demo data)', ''))
      where decision_reason like '%(demo data)%';
  `);
}

export async function down(): Promise<void> {
  // The minutes that were set to none cannot be recovered, and are not meant to be.
}
