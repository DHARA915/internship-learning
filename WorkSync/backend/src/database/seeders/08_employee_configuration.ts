import type { Knex } from 'knex';

const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
/** shift → [start, end, minimum working hours (minutes), night shift] on weekdays. */
const SCHEDULES: Record<string, [string, string, number, boolean]> = {
  'Regular Shift': ['09:00', '18:00', 480, false],
  'Morning Shift': ['06:00', '14:00', 450, false],
  'Evening Shift': ['14:00', '22:00', 450, false],
  'Night Shift': ['22:00', '06:00', 450, true],
};
const GRACE: Record<string, number> = { 'Regular Shift': 15, 'Morning Shift': 10, 'Evening Shift': 10, 'Night Shift': 15, 'Flexible Shift': 30 };
const TAG_COLORS: Record<string, string> = {
  'High Performer': '#16a34a', 'New Joiner': '#2563eb', Mentor: '#9333ea', 'Remote Eligible': '#0891b2', 'Key Resource': '#e54f38',
};
const ROTATING_SHIFTS: Record<string, string[]> = {
  'Day / Evening Rotation': ['Morning Shift', 'Evening Shift'],
  'Three Shift Rotation': ['Morning Shift', 'Evening Shift', 'Night Shift'],
};
const ROTATING_WORK_TYPES: Record<string, string[]> = {
  'Office / Home Alternate': ['Work From Office', 'Work From Home'],
  'Hybrid Rotation': ['Work From Office', 'Hybrid', 'Work From Home'],
};
const ACTION_TYPES: [string, 'warning' | 'suspension' | 'dismissal', boolean][] = [
  ['Verbal Warning', 'warning', false], ['Written Warning', 'warning', false],
  ['Suspension', 'suspension', true], ['Termination', 'dismissal', true],
];
const FIELDS: [string, 'text' | 'number' | 'date' | 'select', string[], boolean][] = [
  ['Blood Group', 'select', ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'], false],
  ['T-Shirt Size', 'select', ['S', 'M', 'L', 'XL', 'XXL'], false],
  ['Passport Number', 'text', [], false],
];

const ids = async (knex: Knex, table: string) =>
  Object.fromEntries(((await knex(table).select('id', 'name')) as { id: number; name: string }[]).map((row) => [row.name, row.id]));

/**
 * Sample Employee → Configuration data (development only). Each list is filled only while it is
 * empty, and existing shifts / tags only get a grace time or colour where they have none, so
 * running it again never changes what you set yourself.
 */
export async function seed(knex: Knex): Promise<void> {
  if (process.env.NODE_ENV === 'production') return;
  const shift = await ids(knex, 'shifts');
  const workType = await ids(knex, 'work_types');

  for (const [name, minutes] of Object.entries(GRACE)) {
    if (shift[name]) await knex('shifts').where({ id: shift[name], grace_minutes: null }).update({ grace_minutes: minutes });
  }
  for (const [name, color] of Object.entries(TAG_COLORS)) {
    await knex('employee_tags').where({ name, color: '#e54f38' }).update({ color });
  }

  if (!(await knex('shift_schedules').first('id'))) {
    const rows = Object.entries(SCHEDULES).filter(([key]) => shift[key]).flatMap(([shiftName, [start, end, min, night]]) =>
      WEEKDAYS.map((day) => ({ shift_id: shift[shiftName], day, start_time: start, end_time: end, minimum_working_minutes: min, is_night_shift: night,
        auto_checkout: night, auto_checkout_time: night ? '07:00' : null })));
    if (rows.length) await knex('shift_schedules').insert(rows);
  }

  for (const [table, stepTable, parent, ref, data, refIds] of [
    ['rotating_shifts', 'rotating_shift_steps', 'rotating_shift_id', 'shift_id', ROTATING_SHIFTS, shift],
    ['rotating_work_types', 'rotating_work_type_steps', 'rotating_work_type_id', 'work_type_id', ROTATING_WORK_TYPES, workType],
  ] as const) {
    if (await knex(table).first('id')) continue;
    for (const [name, steps] of Object.entries(data)) {
      if (!steps.every((step) => refIds[step])) continue;
      const [row] = await knex(table).insert({ name }).returning('id');
      await knex(stepTable).insert(steps.map((step, index) => ({ [parent]: row.id, position: index + 1, [ref]: refIds[step] })));
    }
  }

  if (!(await knex('disciplinary_action_types').first('id'))) {
    await knex('disciplinary_action_types').insert(ACTION_TYPES.map(([name, action_type, block_login]) => ({ name, action_type, block_login })));
  }
  if (!(await knex('employee_additional_fields').first('id'))) {
    await knex('employee_additional_fields').insert(FIELDS.map(([name, field_type, options, is_required], index) =>
      ({ name, field_type, options: JSON.stringify(options), is_required, sort_order: index + 1 })));
  }
}
