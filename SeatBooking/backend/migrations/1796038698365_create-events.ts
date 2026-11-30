import type { MigrationBuilder } from 'node-pg-migrate';

/**
 * Events: a show in one hall (seat map) at a given time, with a price per seat category.
 *
 *   seat_maps 1 ── n events 1 ── n event_prices   (price per seat category)
 *                          1 ── n event_seats    (this event's copy of every seat: available | booked)
 *
 * event_seats is what the booking modules lock (SELECT ... FOR UPDATE) and mark booked.
 * Holds live in Redis, so a seat is only ever "available" or "booked" in the database.
 */
export async function up(pgm: MigrationBuilder): Promise<void> {
  // lets the exclusion constraint below combine "same hall" (=) with "overlapping time" (&&)
  pgm.createExtension('btree_gist', { ifNotExists: true });

  pgm.createType('event_status', ['draft', 'published', 'cancelled']);
  pgm.createType('event_seat_status', ['available', 'booked']);

  pgm.createTable('events', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    // RESTRICT: a seat map (hall) with events cannot be deleted
    seat_map_id: { type: 'uuid', notNull: true, references: 'seat_maps', onDelete: 'RESTRICT', referencesConstraintName: 'events_seat_map_id_fkey' },
    title: { type: 'varchar(160)', notNull: true },
    description: { type: 'text' },
    image_url: { type: 'text' },
    starts_at: { type: 'timestamptz', notNull: true },
    ends_at: { type: 'timestamptz', notNull: true },
    status: { type: 'event_status', notNull: true, default: 'draft' },
    published_at: { type: 'timestamptz' },
    cancelled_at: { type: 'timestamptz' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.addConstraint('events', 'events_time_order_ck', { check: 'ends_at > starts_at' });

  // One hall cannot host two (non-cancelled) events at overlapping times.
  // Enforced by the database, so even two simultaneous requests cannot both succeed.
  pgm.sql(`
    ALTER TABLE events ADD CONSTRAINT events_no_overlap
    EXCLUDE USING gist (seat_map_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
    WHERE (status <> 'cancelled')`);

  pgm.createIndex('events', ['status', 'starts_at']);
  pgm.createTrigger('events', 'events_set_updated_at', { when: 'BEFORE', operation: 'UPDATE', level: 'ROW', function: 'set_updated_at' });

  pgm.createTable('event_prices', {
    event_id: { type: 'uuid', notNull: true, references: 'events', onDelete: 'CASCADE' },
    category: { type: 'seat_category', notNull: true },
    price: { type: 'numeric(10,2)', notNull: true, check: 'price >= 0' },
  });
  pgm.addConstraint('event_prices', 'event_prices_pk', { primaryKey: ['event_id', 'category'] });

  pgm.createTable('event_seats', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    event_id: { type: 'uuid', notNull: true, references: 'events', onDelete: 'CASCADE' },
    // RESTRICT: the seats of a layout that events use cannot be re-drawn
    seat_id: { type: 'uuid', notNull: true, references: 'seats', onDelete: 'RESTRICT', referencesConstraintName: 'event_seats_seat_id_fkey' },
    status: { type: 'event_seat_status', notNull: true, default: 'available' },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.addConstraint('event_seats', 'event_seats_event_seat_uq', { unique: ['event_id', 'seat_id'] });
  pgm.createIndex('event_seats', ['event_id', 'status']);
  pgm.createTrigger('event_seats', 'event_seats_set_updated_at', { when: 'BEFORE', operation: 'UPDATE', level: 'ROW', function: 'set_updated_at' });
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.dropTable('event_seats');
  pgm.dropTable('event_prices');
  pgm.dropTable('events');
  pgm.dropType('event_seat_status');
  pgm.dropType('event_status');
  // btree_gist is left installed: other databases objects may use it
}
