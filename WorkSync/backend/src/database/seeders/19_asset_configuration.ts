import type { Knex } from 'knex';

const CATEGORIES = [
  { name: 'Laptop', description: 'Laptops and notebooks' },
  { name: 'Mobile Phone', description: 'Company phones and tablets' },
  { name: 'Monitor', description: 'Screens and displays' },
  { name: 'Keyboard & Mouse', description: 'Input devices and accessories' },
  { name: 'Furniture', description: 'Desks, chairs and cabinets' },
];

const BATCHES = [
  { batch_number: 'BATCH-2026-01', description: 'January 2026 laptop purchase' },
  { batch_number: 'BATCH-2026-02', description: 'February 2026 monitors and accessories' },
  { batch_number: 'BATCH-2026-03', description: 'March 2026 office furniture' },
];

/** Standard asset configuration (development only): categories and batches. One that already exists (capitals ignored) is left as it is, so ones added in the app are never touched. */
export async function seed(knex: Knex): Promise<void> {
  const admin = await knex('users').where({ username: 'admin' }).first('id');
  for (const category of CATEGORIES) {
    const exists = await knex('asset_categories').whereRaw('lower(name) = lower(?)', [category.name]).first('id');
    if (!exists) await knex('asset_categories').insert({ ...category, created_by: admin?.id ?? null });
  }
  for (const batch of BATCHES) {
    const exists = await knex('asset_batches').whereRaw('lower(batch_number) = lower(?)', [batch.batch_number]).first('id');
    if (!exists) await knex('asset_batches').insert({ ...batch, created_by: admin?.id ?? null });
  }
}
