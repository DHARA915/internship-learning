import type { Knex } from 'knex';

/**
 * Session tokens that were signed out before they ran out. A token is checked by its signature, so without this list a copy of it would keep working until it
 * expires. Only a fingerprint (SHA-256) is stored, never the token, and a row is deleted once its token has expired anyway.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('revoked_tokens', (table) => {
    table.string('token_hash', 64).primary();
    table.timestamp('expires_at', { useTz: true }).notNullable().index();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTable('revoked_tokens');
}
