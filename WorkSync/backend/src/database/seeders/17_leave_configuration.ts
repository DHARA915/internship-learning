import type { Knex } from 'knex';

const LEAVE_TYPES = [
  { name: 'Annual Leave', payment: 'paid', total_days: 20, require_approval: true, require_attachment: false, carryforward: 'carry', carryforward_max: 5, min_notice_days: 3, allow_half_day: false },
  { name: 'Sick Leave', payment: 'paid', total_days: 9, require_approval: true, require_attachment: false, exclude_company_leaves: false, exclude_holidays: false, allow_half_day: false },
  { name: 'Casual Leave', payment: 'paid', total_days: 6, require_approval: true, require_attachment: false, max_days_per_request: 3, allow_half_day: false },
  { name: 'Unpaid Leave', payment: 'unpaid', total_days: 0, require_approval: true, require_attachment: false, reset_period: 'none', allow_half_day: false },
];
// ISO weekdays: 6 = Saturday, 7 = Sunday.
const COMPANY_LEAVES = [{ weekday: 6, week_of_month: null }, { weekday: 7, week_of_month: null }];
const HOLIDAYS = [
  { name: "New Year's Day", start_date: '2027-01-01', end_date: '2027-01-01', is_recurring: true },
  { name: 'Labour Day', start_date: '2027-05-01', end_date: '2027-05-01', is_recurring: true },
  { name: 'Christmas Day', start_date: '2026-12-25', end_date: '2026-12-25', is_recurring: true },
];

const ASSIGNED_DATE = '2026-01-01';

/** Standard leave configuration (development only): the usual types, Saturday and Sunday off, a few fixed-date holidays, and each employee's days for the year. Each part is added only while its table is empty. */
export async function seed(knex: Knex): Promise<void> {
  const admin = await knex('users').where({ username: 'admin' }).first('id');
  const by = { created_by: admin?.id ?? null, updated_by: admin?.id ?? null };
  if (!(await knex('leave_types').first('id'))) await knex('leave_types').insert(LEAVE_TYPES.map((leaveType) => ({ ...leaveType, ...by })));
  if (!(await knex('company_leaves').first('id'))) await knex('company_leaves').insert(COMPANY_LEAVES.map((rule) => ({ ...rule, ...by })));
  if (!(await knex('holidays').first('id'))) await knex('holidays').insert(HOLIDAYS.map((holiday) => ({ ...holiday, ...by })));
  // Every active employee holds this year's days of each leave type that has a yearly limit (the unpaid type has none). Added only while there are no balances.
  if (!(await knex('leave_balances').first('id'))) {
    const [employees, limited] = await Promise.all([knex('employees').where({ is_active: true }).pluck('id'), knex('leave_types').where({ is_active: true }).where('total_days', '>', 0).select('id', 'total_days')]);
    const balances = employees.flatMap((employeeId: number) => limited.map((leaveType) => ({
      employee_id: employeeId, leave_type_id: leaveType.id, assigned_days: leaveType.total_days, carryforward_days: 0, used_days: 0, assigned_date: ASSIGNED_DATE, cycle_start: ASSIGNED_DATE, ...by,
    })));
    if (balances.length) {
      const created = await knex('leave_balances').insert(balances).returning(['id', 'assigned_days']);
      await knex('leave_ledger').insert(created.map((balance: { id: number; assigned_days: string }) => ({ balance_id: balance.id, change_days: balance.assigned_days, reason: 'assigned', balance_after: balance.assigned_days, actor_id: admin?.id ?? null })));
    }
  }
}
