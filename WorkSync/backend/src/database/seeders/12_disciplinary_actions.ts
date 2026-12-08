import type { Knex } from 'knex';

type Sample = [type: string, badges: string[], description: string, startDate: string, length?: { unit_in: 'days'; days: number }];

/** A few past actions so the Disciplinary Actions tab isn't empty (none blocks a demo login today). */
const SAMPLES: Sample[] = [
  ['Verbal Warning', ['EMP0009', 'EMP0003', 'EMP0010'], 'Late arrival, first occurrence.', '2026-11-20'],
  ['Written Warning', ['EMP0012'], 'Repeated late arrival after a verbal warning.', '2026-11-28'],
  ['Suspension', ['EMP0013'], 'Misuse of company equipment.', '2026-10-05', { unit_in: 'days', days: 3 }],
];

export async function seed(knex: Knex): Promise<void> {
  if (await knex('disciplinary_actions').first('id')) return;
  const types = new Map<string, number>((await knex('disciplinary_action_types').select('id', 'name')).map((type) => [type.name, type.id]));
  const employees = new Map<string, number>((await knex('employees').select('id', 'badge_id')).map((employee) => [employee.badge_id, employee.id]));
  for (const [type, badges, description, start_date, length] of SAMPLES) {
    const ids = badges.map((badge) => employees.get(badge)).filter((id): id is number => !!id);
    if (!types.has(type) || !ids.length) continue;
    const [row] = await knex('disciplinary_actions').insert({ action_type_id: types.get(type), description, start_date, ...length }).returning('id');
    await knex('disciplinary_action_employees').insert(ids.map((employee_id) => ({ action_id: (row as { id: number }).id, employee_id })));
  }
}
