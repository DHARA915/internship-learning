import type { Knex } from 'knex';

/** Existing lists that Employee → Configuration manages: names become unique regardless of capitals. */
const LISTS = ['shifts', 'work_types', 'employee_types', 'employee_tags'] as const;

/** Foreign keys to those lists, with the rule they had before: anything in use can no longer be deleted. */
const REFS: [table: string, column: string, target: string, before: 'SET NULL' | 'CASCADE'][] = [
  ['employee_work_info', 'shift_id', 'shifts', 'SET NULL'],
  ['employee_work_info', 'work_type_id', 'work_types', 'SET NULL'],
  ['employee_work_info', 'employee_type_id', 'employee_types', 'SET NULL'],
  ['employee_contracts', 'shift_id', 'shifts', 'SET NULL'],
  ['employee_contracts', 'work_type_id', 'work_types', 'SET NULL'],
  ['employee_work_info_tags', 'tag_id', 'employee_tags', 'CASCADE'],
];

async function setRule(knex: Knex, rule: (reference: (typeof REFS)[number]) => string) {
  for (const reference of REFS) {
    const [table, column, target] = reference;
    await knex.raw(`alter table ?? drop constraint ??, add constraint ?? foreign key (??) references ?? (id) on delete ${rule(reference)}`,
      [table, `${table}_${column}_foreign`, `${table}_${column}_foreign`, column, target]);
  }
}

/** Unique name regardless of capitals, and no blank names. */
async function nameRules(knex: Knex, table: string) {
  await knex.raw(`create unique index ?? on ?? (lower(name))`, [`${table}_name_lower_unique`, table]);
  await knex.raw(`alter table ?? add constraint ?? check (length(trim(name)) > 0)`, [table, `${table}_name_not_blank`]);
}

/**
 * Employee → Configuration: shift grace time and schedules, rotating shifts and work types,
 * tag colours, disciplinary action types and additional info fields.
 */
export async function up(knex: Knex): Promise<void> {
  for (const table of LISTS) await nameRules(knex, table);
  await knex.schema.alterTable('shifts', (table) => table.integer('grace_minutes'));
  await knex.raw('alter table shifts add constraint shifts_grace_minutes_range check (grace_minutes between 0 and 120)');
  await knex.schema.alterTable('employee_tags', (table) => table.string('color', 7).notNullable().defaultTo('#e54f38'));
  await knex.raw("alter table employee_tags add constraint employee_tags_color_hex check (color ~ '^#[0-9a-f]{6}$')");

  await knex.schema.createTable('shift_schedules', (table) => {
    table.increments('id');
    table.integer('shift_id').notNullable().references('id').inTable('shifts').onDelete('RESTRICT');
    table.string('day', 10).notNullable();
    table.time('start_time').notNullable();
    table.time('end_time').notNullable();
    table.integer('minimum_working_minutes').notNullable();
    table.boolean('is_night_shift').notNullable().defaultTo(false);
    table.boolean('auto_checkout').notNullable().defaultTo(false);
    table.time('auto_checkout_time');
    table.timestamps(true, true);
    table.unique(['shift_id', 'day'], { indexName: 'shift_schedules_shift_day_unique' });
  });
  await knex.raw(`
    alter table shift_schedules add constraint shift_schedules_day_valid
      check (day in ('monday','tuesday','wednesday','thursday','friday','saturday','sunday'));
    alter table shift_schedules add constraint shift_schedules_minimum_valid check (minimum_working_minutes between 0 and 1440);
    alter table shift_schedules add constraint shift_schedules_times_valid check (is_night_shift or end_time > start_time);
    alter table shift_schedules add constraint shift_schedules_auto_checkout_time check (not auto_checkout or auto_checkout_time is not null);
  `);

  // Rotations: a name plus an ordered list of steps.
  for (const [table, stepTable, ref, refTable] of [
    ['rotating_shifts', 'rotating_shift_steps', 'shift_id', 'shifts'],
    ['rotating_work_types', 'rotating_work_type_steps', 'work_type_id', 'work_types'],
  ] as const) {
    const parent = `${table.replace(/s$/, '')}_id`;
    await knex.schema.createTable(table, (currentTable) => {
      currentTable.increments('id');
      currentTable.string('name', 100).notNullable();
      currentTable.timestamps(true, true);
    });
    await nameRules(knex, table);
    await knex.schema.createTable(stepTable, (currentTable) => {
      currentTable.increments('id');
      currentTable.integer(parent).notNullable().references('id').inTable(table).onDelete('CASCADE');
      currentTable.smallint('position').notNullable();
      currentTable.integer(ref).notNullable().references('id').inTable(refTable).onDelete('RESTRICT');
      currentTable.unique([parent, 'position']);
      currentTable.unique([parent, ref]);
    });
  }

  await knex.schema.createTable('disciplinary_action_types', (table) => {
    table.increments('id');
    table.string('name', 100).notNullable();
    table.string('action_type', 20).notNullable();
    table.boolean('block_login').notNullable().defaultTo(false);
    table.timestamps(true, true);
  });
  await nameRules(knex, 'disciplinary_action_types');
  await knex.raw(`
    alter table disciplinary_action_types add constraint disciplinary_action_types_type_valid
      check (action_type in ('warning','suspension','dismissal'));
    alter table disciplinary_action_types add constraint disciplinary_action_types_block_login
      check (not block_login or action_type <> 'warning');
  `);

  await knex.schema.createTable('employee_additional_fields', (table) => {
    table.increments('id');
    table.string('name', 100).notNullable();
    table.string('field_type', 10).notNullable();
    table.jsonb('options').notNullable().defaultTo('[]');
    table.boolean('is_required').notNullable().defaultTo(false);
    table.timestamps(true, true);
  });
  await nameRules(knex, 'employee_additional_fields');
  await knex.raw(`alter table employee_additional_fields add constraint employee_additional_fields_type_valid
    check (field_type in ('text','number','date','select'))`);

  await setRule(knex, () => 'RESTRICT');
}

export async function down(knex: Knex): Promise<void> {
  await setRule(knex, ([, , , before]) => before);
  for (const table of ['employee_additional_fields', 'disciplinary_action_types', 'rotating_work_type_steps', 'rotating_work_types',
    'rotating_shift_steps', 'rotating_shifts', 'shift_schedules']) await knex.schema.dropTable(table);
  await knex.raw('alter table employee_tags drop constraint employee_tags_color_hex');
  await knex.schema.alterTable('employee_tags', (table) => table.dropColumn('color'));
  await knex.raw('alter table shifts drop constraint shifts_grace_minutes_range');
  await knex.schema.alterTable('shifts', (table) => table.dropColumn('grace_minutes'));
  for (const table of LISTS) {
    await knex.raw('alter table ?? drop constraint ??', [table, `${table}_name_not_blank`]);
    await knex.raw('drop index ??', [`${table}_name_lower_unique`]);
  }
}
