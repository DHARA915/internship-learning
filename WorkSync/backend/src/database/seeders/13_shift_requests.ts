import type { Knex } from 'knex';

type Emp = { id: number; shift_id: number | null };
type Sample = {
  who: string; shift: string; from: number; till: number | null; description: string;
  status?: 'requested' | 'approved' | 'canceled'; partner?: string; response?: 'pending' | 'available' | 'not_available';
};

/** `who` / `partner`: a demo login's email, a badge id, or "report" (Daniel Nguyen's first direct report). Dates are days from today. */
const SAMPLES: Sample[] = [
  { who: 'hannah.kim@example.com', shift: 'Morning Shift', from: 3, till: 7, description: 'Morning classes this week.' },
  { who: 'hannah.kim@example.com', shift: 'Regular Shift', from: 20, till: 22, description: 'Covering the release window.', status: 'canceled' },
  { who: 'report', shift: 'Morning Shift', from: 2, till: 4, description: 'Doctor appointment in the evenings.' },
  { who: 'report', shift: 'Flexible Shift', from: 9, till: null, description: 'Moving to a flexible schedule.', status: 'approved' },
  { who: 'EMP0014', shift: 'Evening Shift', from: 10, till: 14, description: 'Childcare in the mornings.', status: 'approved' },
  { who: 'EMP0006', shift: 'Flexible Shift', from: 5, till: null, description: 'Permanent move to flexible hours.' },
  // Swaps stay within one reporting manager: Priya and Hannah report to Daniel; Liam and Jacob to Emily.
  { who: 'report', shift: 'shift-of:hannah.kim@example.com', from: 6, till: 8, description: 'Swap for a family event.', partner: 'hannah.kim@example.com', response: 'pending' },
  { who: 'hannah.kim@example.com', shift: 'shift-of:report', from: 12, till: 13, description: 'Swap to attend a training.', partner: 'report', response: 'available' },
  { who: 'EMP0012', shift: 'shift-of:EMP0010', from: 4, till: 5, description: 'Swap for a weekend trip.', partner: 'EMP0010', response: 'not_available', status: 'canceled' },
];

const day = (offset: number) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

/** A few requests in every status, including swaps, so both Requests tabs aren't empty. */
export async function seed(knex: Knex): Promise<void> {
  if (await knex('shift_requests').first('id')) return;
  const shifts = new Map<string, number>((await knex('shifts').select('id', 'name')).map((text) => [text.name, text.id]));
  const base = () => knex('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').where('e.is_active', true).first<Emp>('e.id', 'w.shift_id');
  const daniel = await base().where('e.email', 'daniel.nguyen@example.com');
  const find = async (key: string): Promise<Emp | undefined> => {
    if (key === 'report') return daniel && base().where('w.reporting_manager_id', daniel.id).orderBy('e.id');
    return key.includes('@') ? base().where('e.email', key) : base().where('e.badge_id', key);
  };
  for (const sample of SAMPLES) {
    const emp = await find(sample.who);
    const partner = sample.partner ? await find(sample.partner) : undefined;
    const shiftId = sample.shift.startsWith('shift-of:') ? (await find(sample.shift.slice(9)))?.shift_id : shifts.get(sample.shift);
    if (!emp || !shiftId || shiftId === emp.shift_id || (sample.partner && (!partner || partner.id === emp.id))) continue;
    const status = sample.status ?? 'requested';
    await knex('shift_requests').insert({
      employee_id: emp.id, shift_id: shiftId, previous_shift_id: emp.shift_id, requested_date: day(sample.from),
      requested_till: sample.till === null ? null : day(sample.till), is_permanent: sample.till === null, description: sample.description, status,
      reallocate_to: partner?.id ?? null, partner_previous_shift_id: partner?.shift_id ?? null, partner_response: partner ? sample.response : null,
      decided_at: status === 'requested' ? null : knex.fn.now(),
    });
  }
}
