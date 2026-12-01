import type { MigrationBuilder } from 'node-pg-migrate';

/**
 * Reservations (bookings): which user booked which seats of an event.
 *
 *   events 1 ── n reservations 1 ── n reservation_seats n ── 1 event_seats
 *   users  1 ── n reservations
 *
 * Double-booking protection, in layers:
 *  1. booking only works for seats the user holds in Redis (seat.service / booking.service)
 *  2. the booking transaction locks the event_seats rows (SELECT ... FOR UPDATE) and only books "available" ones
 *  3. a partial UNIQUE index: an event seat can be in at most ONE active reservation, enforced by Postgres
 */
export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.createType('reservation_status', ['confirmed', 'cancelled']);

  pgm.createTable('reservations', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    // short code shown on the ticket, e.g. "SB-7K2M9Q"
    code: { type: 'varchar(16)', notNull: true, unique: true },
    // RESTRICT: booking history is kept; events with bookings cannot be deleted
    event_id: { type: 'uuid', notNull: true, references: 'events', onDelete: 'RESTRICT' },
    user_id: { type: 'uuid', notNull: true, references: 'users', onDelete: 'RESTRICT' },
    status: { type: 'reservation_status', notNull: true, default: 'confirmed' },
    seat_count: { type: 'smallint', notNull: true, check: 'seat_count > 0' },
    total_amount: { type: 'numeric(10,2)', notNull: true, check: 'total_amount >= 0' },
    cancelled_at: { type: 'timestamptz' },
    // 'user' = the customer cancelled, 'event' = the event was cancelled by an admin
    cancelled_by: { type: 'varchar(10)', check: "cancelled_by IN ('user', 'event')" },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.createIndex('reservations', ['user_id', 'created_at']);
  pgm.createIndex('reservations', ['event_id', 'status']);
  pgm.createTrigger('reservations', 'reservations_set_updated_at', { when: 'BEFORE', operation: 'UPDATE', level: 'ROW', function: 'set_updated_at' });

  pgm.createTable('reservation_seats', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    reservation_id: { type: 'uuid', notNull: true, references: 'reservations', onDelete: 'CASCADE' },
    event_seat_id: { type: 'uuid', notNull: true, references: 'event_seats', onDelete: 'RESTRICT' },
    // copies at booking time: the ticket keeps its label and price even if the hall or prices change later
    label: { type: 'varchar(10)', notNull: true },
    category: { type: 'seat_category', notNull: true },
    price: { type: 'numeric(10,2)', notNull: true, check: 'price >= 0' },
    // false once the reservation is cancelled (the seat is free again)
    active: { type: 'boolean', notNull: true, default: true },
  });
  pgm.addConstraint('reservation_seats', 'reservation_seats_reservation_seat_uq', { unique: ['reservation_id', 'event_seat_id'] });

  // THE double-booking guard: one seat, at most one active reservation
  pgm.sql('CREATE UNIQUE INDEX reservation_seats_one_active_uq ON reservation_seats (event_seat_id) WHERE active');
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.dropTable('reservation_seats');
  pgm.dropTable('reservations');
  pgm.dropType('reservation_status');
}
