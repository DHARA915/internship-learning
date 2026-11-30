import type { MigrationBuilder } from 'node-pg-migrate';

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.createType('user_role', ['admin', 'user']);

  // Shared trigger: keeps updated_at fresh on every UPDATE (reused by later tables)
  pgm.createFunction(
    'set_updated_at',
    [],
    { returns: 'trigger', language: 'plpgsql', replace: true },
    `BEGIN NEW.updated_at = now(); RETURN NEW; END;`,
  );

  pgm.createTable('users', {
    id: { type: 'uuid', primaryKey: true, default: pgm.func('gen_random_uuid()') },
    name: { type: 'varchar(120)', notNull: true },
    email: { type: 'varchar(255)', notNull: true },
    password_hash: { type: 'text', notNull: true },
    role: { type: 'user_role', notNull: true, default: 'user' },
    is_active: { type: 'boolean', notNull: true, default: true },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  // Case-insensitive unique email
  pgm.sql('CREATE UNIQUE INDEX users_email_lower_uq ON users (lower(email))');

  pgm.createTrigger('users', 'users_set_updated_at', {
    when: 'BEFORE',
    operation: 'UPDATE',
    level: 'ROW',
    function: 'set_updated_at',
  });
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.dropTable('users');
  pgm.dropFunction('set_updated_at', []);
  pgm.dropType('user_role');
}
