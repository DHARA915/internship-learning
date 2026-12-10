import type { Knex } from 'knex';

const LEAVE_TYPES = [
  { name: 'Annual Leave', payment: 'paid', total_days: 20, require_approval: true, require_attachment: false, carryforward: 'carry', carryforward_max: 5 },
  { name: 'Sick Leave', payment: 'paid', total_days: 9, require_approval: true, require_attachment: false, exclude_company_leaves: false, exclude_holidays: false },
  { name: 'Casual Leave', payment: 'paid', total_days: 6, require_approval: true, require_attachment: false, max_days_per_request: 3 },
  { name: 'Unpaid Leave', payment: 'unpaid', total_days: 0, require_approval: true, require_attachment: false, reset_period: 'none' },
];
// ISO weekdays: 6 = Saturday, 7 = Sunday.
const COMPANY_LEAVES = [{ weekday: 6, week_of_month: null }, { weekday: 7, week_of_month: null }];
const HOLIDAYS = [
  { name: "New Year's Day", start_date: '2027-01-01', end_date: '2027-01-01', is_recurring: true },
  { name: 'Labour Day', start_date: '2027-05-01', end_date: '2027-05-01', is_recurring: true },
  { name: 'Christmas Day', start_date: '2026-12-25', end_date: '2026-12-25', is_recurring: true },
];

/** Standard leave configuration (development only): the usual types, Saturday and Sunday off, a few fixed-date holidays. Each part is added only while its table is empty. */
export async function seed(knex: Knex): Promise<void> {
  const admin = await knex('users').where({ username: 'admin' }).first('id');
  const by = { created_by: admin?.id ?? null, updated_by: admin?.id ?? null };
  if (!(await knex('leave_types').first('id'))) await knex('leave_types').insert(LEAVE_TYPES.map((leaveType) => ({ ...leaveType, ...by })));
  if (!(await knex('company_leaves').first('id'))) await knex('company_leaves').insert(COMPANY_LEAVES.map((rule) => ({ ...rule, ...by })));
  if (!(await knex('holidays').first('id'))) await knex('holidays').insert(HOLIDAYS.map((holiday) => ({ ...holiday, ...by })));
}
