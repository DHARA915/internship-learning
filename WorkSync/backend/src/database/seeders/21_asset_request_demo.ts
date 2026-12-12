import type { Knex } from 'knex';

type Demo = { username: string; category: string; description: string; outcome: 'waiting' | 'rejected' | 'given' | 'return_waiting' | 'return_rejected'; serial?: string; condition?: string; why?: string };

const DEMOS: Demo[] = [
  { username: 'employee', category: 'Laptop', description: 'My laptop is slow for the new project', outcome: 'given', serial: 'LAP-001' },
  { username: 'employee', category: 'Monitor', description: 'A second screen for testing', outcome: 'waiting' },
  { username: 'employee', category: 'Mobile Phone', description: 'For on-call duty', outcome: 'rejected', why: 'On-call phones are limited to the support team' },
  { username: 'manager', category: 'Laptop', description: 'New joiner in my team needs a laptop', outcome: 'return_waiting', serial: 'LAP-002', condition: 'minor' },
  { username: 'manager', category: 'Keyboard & Mouse', description: 'Keyboard stopped working', outcome: 'return_rejected', serial: 'KEY-0001', condition: 'healthy', why: 'The keyboard shows damage that was not reported' },
  { username: 'hrexecutive', category: 'Laptop', description: 'Needed for the HR analytics work', outcome: 'waiting' },
];

/** Demo requests, hand-overs and returns (development only): written only while there are no requests. Chairs are all marked damaged so one asset shows "Not available". */
export async function seed(knex: Knex): Promise<void> {
  if (await knex('asset_requests').first('id')) return;
  const admin = await knex('users').where({ username: 'admin' }).first('id');
  const today = new Date().toISOString().slice(0, 10);
  for (const demo of DEMOS) {
    const user = await knex('users').where({ username: demo.username }).first('employee_id');
    const category = await knex('asset_categories').where({ name: demo.category }).first('id');
    if (!user?.employee_id || !category) continue;
    const decided = demo.outcome !== 'waiting';
    const [request] = await knex('asset_requests').insert({
      employee_id: user.employee_id, category_id: category.id, description: demo.description, status: demo.outcome === 'waiting' ? 'requested' : demo.outcome === 'rejected' ? 'rejected' : 'approved',
      decided_by: decided ? admin?.id ?? null : null, decided_at: decided ? knex.fn.now() : null, decision_reason: demo.outcome === 'rejected' ? demo.why : null,
    }).returning('id');
    if (!demo.serial) continue;
    const item = await knex('asset_items').where({ serial_no: demo.serial }).first('id');
    if (!item) continue;
    const [allocation] = await knex('asset_allocations').insert({
      request_id: request.id, asset_item_id: item.id, employee_id: user.employee_id, assigned_at: today, assigned_by: admin?.id ?? null,
    }).returning('id');
    await knex('asset_items').where({ id: item.id }).update({ status: 'allocated' });
    if (demo.condition) {
      const rejected = demo.outcome === 'return_rejected';
      await knex('asset_returns').insert({
        allocation_id: allocation.id, return_condition: demo.condition, return_date: today, note: 'Handed back to HR', status: rejected ? 'rejected' : 'requested',
        decided_by: rejected ? admin?.id ?? null : null, decided_at: rejected ? knex.fn.now() : null, decision_reason: rejected ? demo.why : null,
      });
    }
  }
  const chairs = await knex('assets').where({ name: 'Ergonomic Chair' }).first('id');
  if (chairs) await knex('asset_items').where({ asset_id: chairs.id, status: 'available' }).update({ status: 'damaged' });
}
