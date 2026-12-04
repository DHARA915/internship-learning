import type { Knex } from 'knex';
import { applySampleOrg, sampleOrgApplied } from '../sample-org.js';

/**
 * Moves an existing development database onto the sample organization (see ../sample-org).
 * Runs once: skipped in production and when the sample organization is already there.
 */
export async function seed(knex: Knex): Promise<void> {
  if (process.env.NODE_ENV === 'production' || (await sampleOrgApplied(knex))) return;
  await applySampleOrg(knex);
}
