import type { MigrationBuilder } from 'node-pg-migrate';

/**
 * Seat maps = reusable seat layouts of a venue (e.g. "Audi 1" of PVR Icon).
 *
 *   venues 1 ── n seat_maps 1 ── n seats
 *
 * `seats` are the physical seats of a layout. The booking modules will copy them per event
 * (event_seats -> seats.id with ON DELETE RESTRICT), which automatically blocks deleting
 * or re-drawing a layout that events already use.
 */
export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.createType('seat_category', ['regular', 'premium', 'vip', 'accessible']);

  pgm.createTable('seat_maps', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    // RESTRICT: a venue that still has seat maps cannot be deleted
    venue_id: {
      type: 'uuid',
      notNull: true,
      references: 'venues',
      onDelete: 'RESTRICT',
      referencesConstraintName: 'seat_maps_venue_id_fkey',
    },
    name: { type: 'varchar(120)', notNull: true },
    stage_label: { type: 'varchar(40)', notNull: true, default: 'Screen' },
    // grid size of the layout; seats sit on (row_index, col_index) cells, empty cells are aisles
    rows_count: { type: 'smallint', notNull: true, check: 'rows_count BETWEEN 1 AND 30' },
    cols_count: { type: 'smallint', notNull: true, check: 'cols_count BETWEEN 1 AND 40' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  // one name per venue (case-insensitive), e.g. "Audi 1" can exist in two different venues
  pgm.sql('CREATE UNIQUE INDEX seat_maps_venue_name_lower_uq ON seat_maps (venue_id, lower(name))');

  pgm.createTrigger('seat_maps', 'seat_maps_set_updated_at', {
    when: 'BEFORE',
    operation: 'UPDATE',
    level: 'ROW',
    function: 'set_updated_at',
  });

  pgm.createTable('seats', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    seat_map_id: { type: 'uuid', notNull: true, references: 'seat_maps', onDelete: 'CASCADE' },
    row_index: { type: 'smallint', notNull: true, check: 'row_index >= 0' },
    col_index: { type: 'smallint', notNull: true, check: 'col_index >= 0' },
    row_label: { type: 'varchar(4)', notNull: true }, // "A", "B", ... "AA"
    seat_number: { type: 'smallint', notNull: true, check: 'seat_number > 0' },
    label: { type: 'varchar(10)', notNull: true }, // "A1", shown on tickets
    category: { type: 'seat_category', notNull: true, default: 'regular' },
  });

  // a cell holds at most one seat, and a label is unique inside a layout
  pgm.addConstraint('seats', 'seats_map_cell_uq', { unique: ['seat_map_id', 'row_index', 'col_index'] });
  pgm.addConstraint('seats', 'seats_map_label_uq', { unique: ['seat_map_id', 'label'] });
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.dropTable('seats');
  pgm.dropTable('seat_maps');
  pgm.dropType('seat_category');
}
