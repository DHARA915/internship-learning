import type { Knex } from 'knex';

type Emp = { id: number; work_type_id: number | null };
type Sample = { who: string; workTypes: string[]; from: number; till: number | null; description: string; status?: 'requested' | 'approved' | 'canceled' };

/**
 * `who`: a demo login's email, a badge id, or "report" (Daniel Nguyen's first direct report). `workTypes`: the first one
 * the employee doesn't already have is requested. Dates are days from today.
 */
const SAMPLES: Sample[] = [
  { who: 'hannah.kim@example.com', workTypes: ['Work From Home', 'Remote'], from: 3, till: 6, description: 'Recovering from a minor surgery.' },
  { who: 'hannah.kim@example.com', workTypes: ['Field Work', 'Remote'], from: 18, till: 25, description: 'Renovation work at home.', status: 'canceled' },
  { who: 'report', workTypes: ['Work From Home', 'Remote'], from: 2, till: 4, description: 'Waiting for a furniture delivery.' },
  { who: 'report', workTypes: ['Remote', 'Work From Office'], from: 12, till: null, description: 'Moving further from the office.', status: 'approved' },
  { who: 'daniel.nguyen@example.com', workTypes: ['Work From Home', 'Remote'], from: 5, till: 7, description: 'Quarterly planning from home.' },
  { who: 'EMP0014', workTypes: ['Work From Home', 'Remote'], from: 8, till: 12, description: 'Caring for a family member.', status: 'approved' },
  { who: 'EMP0006', workTypes: ['On-site (Client)', 'Field Work'], from: 4, till: null, description: 'Assigned to the client site.' },
];

const day = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

/** A few work type requests in every status, for the employee, the manager's team and HR to work with. */
export async function seed(knex: Knex): Promise<void> {
  if (await knex('work_type_requests').first('id')) return;
  const types = new Map<string, number>((await knex('work_types').select('id', 'name')).map((type) => [type.name, type.id]));
  const base = () => knex('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').where('e.is_active', true).first<Emp>('e.id', 'w.work_type_id');
  const daniel = await base().where('e.email', 'daniel.nguyen@example.com');
  const find = async (key: string): Promise<Emp | undefined> => {
    if (key === 'report') return daniel && base().where('w.reporting_manager_id', daniel.id).orderBy('e.id');
    return key.includes('@') ? base().where('e.email', key) : base().where('e.badge_id', key);
  };
  for (const sample of SAMPLES) {
    const emp = await find(sample.who);
    const typeId = sample.workTypes.map((workType) => types.get(workType)).find((id) => id && id !== emp?.work_type_id);
    if (!emp || !typeId) continue;
    const status = sample.status ?? 'requested';
    await knex('work_type_requests').insert({
      employee_id: emp.id, work_type_id: typeId, previous_work_type_id: emp.work_type_id, requested_date: day(sample.from),
      requested_till: sample.till === null ? null : day(sample.till), is_permanent: sample.till === null, description: sample.description, status,
      decided_at: status === 'requested' ? null : knex.fn.now(),
    });
  }
}
