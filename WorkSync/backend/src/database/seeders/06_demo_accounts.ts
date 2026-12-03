import type { Knex } from 'knex';
import bcrypt from 'bcryptjs';

/**
 * Demo login for each role, linked to a demo employee (development only; never seeded in production).
 * Reporting Manager is automatic: "manager" gets it because Daniel Nguyen has direct reports.
 */
export const DEMO_ACCOUNTS = [
  { username: 'hrmanager', password: 'HrManager@2026!', employeeEmail: 'olivia.bennett@example.com', role: 'hr_manager' },
  { username: 'hrexecutive', password: 'HrExecutive@2026!', employeeEmail: 'ahmed.hassan@example.com', role: 'hr_executive' },
  { username: 'manager', password: 'Manager@Demo2026!', employeeEmail: 'daniel.nguyen@example.com', role: null },
  { username: 'employee', password: 'Employee@Demo2026!', employeeEmail: 'hannah.kim@example.com', role: null },
] as const;

export async function seed(knex: Knex): Promise<void> {
  if (process.env.NODE_ENV === 'production') return;
  for (const a of DEMO_ACCOUNTS) {
    const emp = await knex('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id')
      .where('e.email', a.employeeEmail).first('e.id', 'e.first_name', 'e.last_name', knex.raw('coalesce(w.email, e.email) as email'));
    if (!emp) continue;
    const exists = await knex('users').whereRaw('lower(username) = ?', [a.username]).orWhere({ employee_id: emp.id }).first('id');
    if (exists) continue;
    const [user] = await knex('users').insert({
      username: a.username, email: emp.email, full_name: `${emp.first_name} ${emp.last_name ?? ''}`.trim(), employee_id: emp.id,
      password_hash: await bcrypt.hash(a.password, 12), password_changed_at: knex.fn.now(),
    }).returning('id');
    if (a.role) {
      const role = await knex('roles').where({ key: a.role }).first('id');
      await knex('user_roles').insert({ user_id: user.id, role_id: role.id });
    }
  }
}
