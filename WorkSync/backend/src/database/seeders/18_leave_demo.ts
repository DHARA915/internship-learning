import fs from 'node:fs';
import path from 'node:path';
import type { Knex } from 'knex';
import { LEAVE_REQUEST_DIR } from '../../config/uploads.js';
import { companyToday } from '../../utils/companyTime.js';
import { buildDemoLeave, FREEZE, type Decider, type DemoContext } from '../demo-leave.js';

const ASSIGNED_DATE = '2026-01-01';
const ATTACHMENT = { file: 'demo-medical-certificate.pdf', name: 'medical-certificate.pdf' };
/** The smallest PDF that opens: a one-page certificate placeholder for the requests that need an attachment. */
const PDF = '%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 120]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj\n4 0 obj<</Length 63>>stream\nBT /F1 14 Tf 20 60 Td (Demo medical certificate) Tj ET\nendstream\nendobj\n5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj\ntrailer<</Root 1 0 R/Size 6>>\n%%EOF\n';
const stamp = (date: string, time = '09:30:00') => `${date}T${time}Z`;

/** More leave types so every rule has an example: no approval, an attachment with carry forward and expiry, notice, a one-off type and length of service. */
const EXTRA_TYPES = [
  { name: 'Compensatory Off', payment: 'paid', total_days: 4, require_approval: false, require_attachment: false, allow_half_day: false, description: 'A day off for working on a weekend. Approved at once, whole days only.' },
  { name: 'Medical Leave', payment: 'paid', total_days: 10, require_approval: true, require_attachment: true, exclude_company_leaves: false, exclude_holidays: false, carryforward: 'carry_expire', carryforward_max: 3, carryforward_expire_months: 3, min_service_months: 3, description: 'Needs a medical certificate, after 3 months of service.' },
  { name: 'Marriage Leave', payment: 'paid', total_days: 5, min_notice_days: 7, reset_period: 'none', max_days_per_request: 5, description: 'Once in a career. Ask 7 days ahead.' },
];

/**
 * Demo leave (development only), for every role and every condition: waiting, approved, rejected and cancelled requests, half days, a leave that spans a weekend,
 * an attachment, a type that needs no approval, carried-forward days with an expiry, an HR adjustment, a refund after a cancel and a request the balance can no
 * longer cover. It is written only while there is no leave at all (so `db:seed` never overwrites real requests); `npm run db:reset-leave` clears the leave and writes it again.
 * Balances and the ledger are worked out in `demo-leave.ts`, the same way approving and cancelling do.
 */
export async function seed(knex: Knex): Promise<void> {
  if (await knex('leave_requests').first('id')) return;
  const users = Object.fromEntries((await knex('users').whereIn('username', ['admin', 'manager', 'hrmanager', 'hrexecutive', 'employee']).select('id', 'username', 'employee_id')).map((user) => [user.username as string, user])) as Record<string, { id: number; employee_id: number | null }>;
  if (!users.manager?.employee_id || !users.employee?.employee_id || !users.hrmanager?.employee_id || !users.hrexecutive?.employee_id) return;
  const by = { created_by: users.admin?.id ?? null, updated_by: users.admin?.id ?? null };

  // The two extra types, and everybody's days of them.
  for (const extra of EXTRA_TYPES) if (!(await knex('leave_types').where({ name: extra.name }).first('id'))) await knex('leave_types').insert({ ...extra, ...by });
  // The two everyday types get the rules a company usually has (notice for annual leave, a certificate for a longer sick leave), unless someone has already set their own.
  await knex('leave_types').where({ name: 'Annual Leave', min_notice_days: 0 }).update({ min_notice_days: 3 });
  // Earlier demo versions asked for a certificate above two days of sick leave and for one with Marriage Leave: attachments are optional by default.
  await knex('leave_types').where({ name: 'Sick Leave', require_attachment: false, attachment_after_days: 2 }).update({ attachment_after_days: null });
  await knex('leave_types').where({ name: 'Marriage Leave', require_attachment: true, description: 'Once in a career. Ask 7 days ahead, with the invitation.' }).update({ require_attachment: false, description: 'Once in a career. Ask 7 days ahead.' });
  // Paternity and Menstrual Leave were demo types of an earlier version; only the ones this seeder wrote (same description) go, with their days.
  const retired = await knex('leave_types').whereIn('name', ['Paternity Leave', 'Menstrual Leave']).whereIn('description', ['For fathers after 6 months of service. Ask 14 days ahead, with the birth certificate.', '12 days a year, 1 a month, for women. Approved at once.']).pluck('id');
  if (retired.length) {
    await knex('leave_ledger').whereIn('balance_id', knex('leave_balances').whereIn('leave_type_id', retired).select('id')).del();
    await knex('leave_balances').whereIn('leave_type_id', retired).del();
    // The seeder runs only when there are no requests, but a type that something else still references is archived, never deleted.
    const inUse = new Set(await knex('leave_requests').whereIn('leave_type_id', retired).pluck('leave_type_id'));
    await knex('leave_types').whereIn('id', retired.filter((id) => !inUse.has(id))).del();
    if (inUse.size) await knex('leave_types').whereIn('id', [...inUse]).update({ is_active: false });
  }
  const types = await knex('leave_types').where({ is_active: true }).select('id', 'name', 'payment', 'total_days', 'require_approval', 'exclude_company_leaves', 'exclude_holidays', 'require_attachment', 'attachment_after_days');
  const activeEmployees: number[] = await knex('employees').where({ is_active: true }).orderBy('id').pluck('id');
  // The two extra types are given only to the people the demo uses them for (below), so HR has people to assign them to in Assigned Leave.
  const extraNames = new Set(EXTRA_TYPES.map((extra) => extra.name));
  const limited = types.filter((leaveType) => Number(leaveType.total_days) > 0 && !extraNames.has(leaveType.name));
  const known = new Set((await knex('leave_balances').select('employee_id', 'leave_type_id')).map((balance) => `${balance.employee_id}|${balance.leave_type_id}`));
  const missing = activeEmployees.flatMap((employeeId) => limited.filter((leaveType) => !known.has(`${employeeId}|${leaveType.id}`)).map((leaveType) => ({
    employee_id: employeeId, leave_type_id: leaveType.id, assigned_days: leaveType.total_days, carryforward_days: 0, used_days: 0, assigned_date: ASSIGNED_DATE, cycle_start: ASSIGNED_DATE, ...by,
  })));
  if (missing.length) {
    const created = await knex('leave_balances').insert(missing).returning(['id', 'assigned_days']);
    await knex('leave_ledger').insert(created.map((balance: { id: number; assigned_days: string }) => ({ balance_id: balance.id, change_days: balance.assigned_days, reason: 'assigned', balance_after: balance.assigned_days, actor_id: users.admin?.id ?? null })));
  }
  // Start from the plain yearly figures, so the demo is the same whatever happened to the balances before.
  await knex.raw('update leave_balances b set assigned_days = t.total_days, carryforward_days = 0, used_days = 0, cycle_start = b.assigned_date, carryforward_expires_on = null from leave_types t where t.id = b.leave_type_id');
  await knex('leave_ledger').whereNot('reason', 'assigned').del();
  // The assigned days are the oldest entry of every balance's history, so the ledger reads in order.
  await knex.raw("update leave_ledger l set created_at = b.assigned_date::timestamp + interval '9 hours' from leave_balances b where b.id = l.balance_id and l.reason = 'assigned'");

  // A restricted period (sick leave still allowed) and a holiday for one department only.
  const sales = await knex('departments').where({ name: 'Sales' }).first('id');
  const engineering = await knex('departments').where({ name: 'Engineering' }).first('id');
  const sick = types.find((leaveType) => leaveType.name === 'Sick Leave');
  if (!(await knex('restricted_periods').where({ title: 'Year-End Freeze' }).first('id'))) {
    const [period] = await knex('restricted_periods').insert({ title: 'Year-End Freeze', start_date: FREEZE.start, end_date: FREEZE.end, description: 'Sales closes the year: no leave except sick leave.', ...by }).returning('id');
    if (sales) await knex('restricted_period_departments').insert({ period_id: period.id, department_id: sales.id });
    if (sick) await knex('restricted_period_leave_types').insert({ period_id: period.id, leave_type_id: sick.id });
  }
  if (engineering && !(await knex('holidays').where({ name: 'Engineering Offsite' }).first('id'))) {
    const [holiday] = await knex('holidays').insert({ name: 'Engineering Offsite', start_date: '2027-02-12', end_date: '2027-02-12', is_recurring: false, is_for_all: false, description: 'Engineering only', ...by }).returning('id');
    await knex('holiday_audiences').insert({ holiday_id: holiday.id, department_id: engineering.id });
  }

  // The people: the four demo accounts, the manager's other reports, and everybody else.
  const manager = users.manager.employee_id;
  const named = new Set([manager, users.employee.employee_id, users.hrmanager.employee_id, users.hrexecutive.employee_id]);
  const reports: number[] = (await knex('employee_work_info').where({ reporting_manager_id: manager }).whereIn('employee_id', activeEmployees).orderBy('employee_id').pluck('employee_id')).filter((id: number) => !named.has(id));
  const others = activeEmployees.filter((id) => !named.has(id) && !reports.includes(id) && id !== 1);
  const context: DemoContext = {
    today: companyToday(), types: types.map((leaveType) => ({ ...leaveType, total_days: Number(leaveType.total_days), attachment_after_days: leaveType.attachment_after_days === null ? null : Number(leaveType.attachment_after_days) })),
    weeklyOffs: await knex('company_leaves').whereNull('company_id').select('weekday', 'week_of_month'),
    holidays: (await knex('holidays').where({ is_for_all: true }).whereNull('company_id').select(knex.raw("to_char(start_date, 'YYYY-MM-DD') as start_date"), knex.raw("to_char(end_date, 'YYYY-MM-DD') as end_date"), 'is_recurring')) as DemoContext['holidays'],
    people: { employee: users.employee.employee_id, manager, hrManager: users.hrmanager.employee_id, hrExecutive: users.hrexecutive.employee_id, reports, others },
  };
  const demo = buildDemoLeave(context);

  fs.mkdirSync(LEAVE_REQUEST_DIR, { recursive: true });
  fs.writeFileSync(path.join(LEAVE_REQUEST_DIR, ATTACHMENT.file), PDF);
  const decidedBy = (decider: Decider | null) => (decider && decider !== 'system' ? (({ manager: users.manager, hrManager: users.hrmanager, hrExecutive: users.hrexecutive, admin: users.admin })[decider]?.id ?? null) : null);
  const ids: number[] = [];
  for (const request of demo.requests) {
    const [created] = await knex('leave_requests').insert({
      employee_id: request.employeeId, leave_type_id: request.leaveTypeId, start_date: request.start, end_date: request.end, start_breakdown: request.startPart, end_breakdown: request.endPart,
      days: request.days, description: request.description, status: request.status, decided_by: decidedBy(request.decider), decided_at: request.decidedAt ? stamp(request.decidedAt, '14:00:00') : null,
      decision_reason: request.reason, attachment_url: request.attachment ? `/uploads/leave-requests/${ATTACHMENT.file}` : null, attachment_name: request.attachment ? ATTACHMENT.name : null,
      created_at: stamp(request.createdAt), updated_at: stamp(request.decidedAt ?? request.createdAt),
    }).returning('id');
    ids.push(created.id as number);
  }
  // Compensatory Off and Medical Leave belong only to the people the demo uses them for: HR can assign them to everyone else.
  const extraIds = types.filter((leaveType) => extraNames.has(leaveType.name)).map((leaveType) => Number(leaveType.id));
  const used = new Set(demo.balances.map((balance) => `${balance.employeeId}|${balance.leaveTypeId}`));
  const stale = (await knex('leave_balances').whereIn('leave_type_id', extraIds).select('id', 'employee_id', 'leave_type_id')).filter((balance) => !used.has(`${balance.employee_id}|${balance.leave_type_id}`)).map((balance) => balance.id as number);
  if (stale.length) await knex('leave_balances').whereIn('id', stale).del();
  for (const balance of demo.balances) {
    let row = await knex('leave_balances').where({ employee_id: balance.employeeId, leave_type_id: balance.leaveTypeId }).first('id');
    if (!row) {
      const leaveType = types.find((candidate) => Number(candidate.id) === balance.leaveTypeId);
      [row] = await knex('leave_balances').insert({ employee_id: balance.employeeId, leave_type_id: balance.leaveTypeId, assigned_days: leaveType?.total_days ?? 0, carryforward_days: 0, used_days: 0, assigned_date: ASSIGNED_DATE, cycle_start: ASSIGNED_DATE, ...by }).returning('id');
      await knex('leave_ledger').insert({ balance_id: row!.id, change_days: leaveType?.total_days ?? 0, reason: 'assigned', balance_after: leaveType?.total_days ?? 0, actor_id: users.admin?.id ?? null, created_at: stamp(ASSIGNED_DATE, '09:00:00') });
    }
    if (!row) continue;
    await knex('leave_balances').where({ id: row.id }).update({ assigned_days: balance.assigned, carryforward_days: balance.carry, used_days: balance.used, carryforward_expires_on: balance.carryExpiresOn });
    if (balance.ledger.length) {
      await knex('leave_ledger').insert(balance.ledger.map((entry) => ({
        balance_id: row.id, change_days: entry.change, reason: entry.reason, balance_after: entry.after, note: entry.note, created_at: stamp(entry.at, '10:00:00'),
        request_id: entry.requestIndex === null ? null : ids[entry.requestIndex] ?? null,
        actor_id: entry.requestIndex === null ? (users.hrmanager?.id ?? null) : decidedBy(demo.requests[entry.requestIndex]?.decider ?? null),
      })));
    }
  }
}
