import type { MigrationBuilder } from 'node-pg-migrate';

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.createTable('venues', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    name: { type: 'varchar(160)', notNull: true },
    city: { type: 'varchar(100)', notNull: true },
    address: { type: 'text' },
    image_url: { type: 'text' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  // The same venue name can exist in different cities, but not twice in one city (case-insensitive)
  pgm.sql('CREATE UNIQUE INDEX venues_name_city_lower_uq ON venues (lower(name), lower(city))');

  pgm.createTrigger('venues', 'venues_set_updated_at', {
    when: 'BEFORE',
    operation: 'UPDATE',
    level: 'ROW',
    function: 'set_updated_at',
  });
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.dropTable('venues');
}