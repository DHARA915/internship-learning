import type { Knex } from 'knex';
import { serialSeries } from '../../utils/assetSerial.js';

interface DemoAsset { name: string; serial: string; quantity: number; category: string; batch: string; cost: number; purchased: string; warranty: string | null; description: string }

const ASSETS: DemoAsset[] = [
  { name: 'Dell Latitude 5440', serial: 'LAP-001', quantity: 10, category: 'Laptop', batch: 'BATCH-2026-01', cost: 950, purchased: '2026-01-12', warranty: '2029-01-12', description: '14-inch business laptop, 16 GB RAM' },
  { name: 'MacBook Pro 14', serial: 'MBP-01', quantity: 5, category: 'Laptop', batch: 'BATCH-2026-01', cost: 1999, purchased: '2026-01-20', warranty: '2027-01-20', description: 'For the design and engineering teams' },
  { name: 'Samsung 27" Monitor', serial: 'MON-001', quantity: 8, category: 'Monitor', batch: 'BATCH-2026-02', cost: 240, purchased: '2024-02-15', warranty: '2025-02-15', description: 'Warranty over: shown under Expired' },
  { name: 'Logitech MX Keys Combo', serial: 'KEY-0001', quantity: 12, category: 'Keyboard & Mouse', batch: 'BATCH-2026-02', cost: 120, purchased: '2026-02-18', warranty: '2028-02-18', description: 'Keyboard and mouse set' },
  { name: 'iPhone 15', serial: 'IPH', quantity: 4, category: 'Mobile Phone', batch: 'BATCH-2026-02', cost: 799, purchased: '2026-02-25', warranty: '2027-02-25', description: 'Serials with no number start at 1 (IPH1, IPH2 ...)' },
  { name: 'Ergonomic Chair', serial: 'CHR-001', quantity: 6, category: 'Furniture', batch: 'BATCH-2026-03', cost: 310, purchased: '2026-03-10', warranty: null, description: 'No warranty tracked' },
];

/** Demo assets (development only): written only while there are no assets at all. Every item starts available; allocations come with the request submodule. */
export async function seed(knex: Knex): Promise<void> {
  if (await knex('assets').first('id')) return;
  const admin = await knex('users').where({ username: 'admin' }).first('id');
  const categories = new Map((await knex('asset_categories').select('id', 'name')).map((row) => [String(row.name), row.id as number]));
  const batches = new Map((await knex('asset_batches').select('id', 'batch_number')).map((row) => [String(row.batch_number), row.id as number]));
  for (const demo of ASSETS) {
    const categoryId = categories.get(demo.category);
    const batchId = batches.get(demo.batch);
    if (!categoryId || !batchId) continue;
    const [created] = await knex('assets').insert({
      name: demo.name, serial_start: demo.serial, purchase_date: demo.purchased, cost_per_item: demo.cost, category_id: categoryId, batch_id: batchId,
      warranty_expiry: demo.warranty, description: demo.description, created_by: admin?.id ?? null,
    }).returning('id');
    await knex('asset_items').insert(serialSeries(demo.serial, demo.quantity).map((serial_no) => ({ asset_id: created.id, serial_no })));
  }
}
