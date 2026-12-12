import type { Knex } from 'knex';

type Past = { username: string; asset: string; serial: string; daysAgo: number; heldDays: number; condition: 'healthy' | 'minor' | 'major' | 'lost' };

const PAST: Past[] = [
  { username: 'employee', asset: 'MacBook Pro 14', serial: 'MBP-01', daysAgo: 90, heldDays: 40, condition: 'healthy' },
  { username: 'manager', asset: 'Dell Latitude 5440', serial: 'LAP-003', daysAgo: 70, heldDays: 30, condition: 'major' },
  { username: 'hrexecutive', asset: 'Samsung 27" Monitor', serial: 'MON-001', daysAgo: 60, heldDays: 20, condition: 'lost' },
  { username: 'employee', asset: 'Logitech MX Keys Combo', serial: 'KEY-0002', daysAgo: 45, heldDays: 15, condition: 'minor' },
];
const ITEM_STATUS = { healthy: 'available', minor: 'available', major: 'damaged', lost: 'lost' } as const;

/** Demo history (development only): hand-overs that were already returned, one of each condition. Written only while no hand-over has been returned yet. */
export async function seed(knex: Knex): Promise<void> {
  if (await knex('asset_allocations').whereNotNull('returned_at').first('id')) return;
  const admin = await knex('users').where({ username: 'admin' }).first('id');
  const dayOf = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
  for (const past of PAST) {
    const user = await knex('users').where({ username: past.username }).first('employee_id');
    const asset = await knex('assets').where({ name: past.asset }).first('id', 'category_id');
    const item = asset && await knex('asset_items').where({ asset_id: asset.id, serial_no: past.serial }).first('id', 'status');
    if (!user?.employee_id || !asset || !item || item.status !== 'available') continue;
    const assigned = dayOf(past.daysAgo);
    const returned = dayOf(past.daysAgo - past.heldDays);
    const [request] = await knex('asset_requests').insert({
      employee_id: user.employee_id, category_id: asset.category_id, description: 'Needed for day-to-day work', status: 'approved', decided_by: admin?.id ?? null, decided_at: assigned,
    }).returning('id');
    const [allocation] = await knex('asset_allocations').insert({
      request_id: request.id, asset_item_id: item.id, employee_id: user.employee_id, assigned_at: assigned, assigned_by: admin?.id ?? null, returned_at: returned,
    }).returning('id');
    await knex('asset_returns').insert({
      allocation_id: allocation.id, return_condition: past.condition, return_date: returned, note: 'Returned to HR', status: 'approved', decided_by: admin?.id ?? null, decided_at: returned,
    });
    await knex('asset_items').where({ id: item.id }).update({ status: ITEM_STATUS[past.condition] });
  }
}
