import type { Knex } from 'knex';

const CATEGORIES = ['Travel', 'Food & Meals', 'Accommodation', 'Fuel', 'Internet & Phone', 'Office Supplies', 'Client Entertainment', 'Training'];

interface DemoClaim {
  title: string; description: string; status: 'pending' | 'approved' | 'rejected' | 'paid';
  items: { category: string; amount: number; daysAgo: number; description: string }[];
  reason?: string; paymentReference?: string;
}

/** One claim in each state, so every tab of Expense Claims has something to show. */
const CLAIMS: DemoClaim[] = [
  { title: 'Client visit to Pune', description: 'Two-day visit to the client office', status: 'pending',
    items: [{ category: 'Travel', amount: 3200, daysAgo: 3, description: 'Train tickets' }, { category: 'Food & Meals', amount: 850, daysAgo: 3, description: 'Lunch and dinner' }, { category: 'Accommodation', amount: 2800, daysAgo: 2, description: 'Hotel, one night' }] },
  { title: 'Office supplies for the team', description: 'Notebooks and markers', status: 'approved',
    items: [{ category: 'Office Supplies', amount: 1450, daysAgo: 10, description: 'Stationery' }] },
  { title: 'Taxi to the airport', description: 'Late flight, no cab available', status: 'rejected', reason: 'Please attach the taxi receipt and send the claim again.',
    items: [{ category: 'Travel', amount: 1800, daysAgo: 15, description: 'Airport taxi' }] },
  { title: 'Online course fee', description: 'React training course', status: 'paid', paymentReference: 'NEFT-DEMO-0001',
    items: [{ category: 'Training', amount: 6500, daysAgo: 25, description: 'Course fee' }] },
];

const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);


export async function seed(knex: Knex): Promise<void> {
  if (process.env.NODE_ENV === 'production') return;

  for (const name of CATEGORIES) {
    const exists = await knex('expense_categories').whereRaw('lower(name) = lower(?)', [name]).first('id');
    if (!exists) await knex('expense_categories').insert({ name });
  }

  const claimant = await knex('users').where({ username: 'employee' }).first('employee_id');
  const manager = await knex('users').where({ username: 'manager' }).first('id');
  const finance = await knex('users').where({ username: 'hrmanager' }).first('id');
  if (!claimant?.employee_id) return; // demo accounts not seeded yet

  const categoryIds = Object.fromEntries((await knex('expense_categories').select('id', 'name')).map((category: { id: number; name: string }) => [category.name, category.id]));

  for (const claim of CLAIMS) {
    const exists = await knex('expense_claims').where({ employee_id: claimant.employee_id, title: claim.title }).first('id');
    if (exists) continue;
    const total = claim.items.reduce((sum, item) => sum + item.amount, 0);
    const submitted = daysAgo(Math.max(...claim.items.map((item) => item.daysAgo)));
    const decided = claim.status === 'pending' ? {} : { decided_by: manager?.id ?? null, decided_at: daysAgo(1) };
    const paid = claim.status === 'paid'
      ? { paid_by: finance?.id ?? null, paid_at: new Date(), payment_reference: claim.paymentReference, payment_note: 'Paid with the monthly salary.' } : {};

    await knex.transaction(async (trx) => {
      const [created] = await trx('expense_claims').insert({
        employee_id: claimant.employee_id, title: claim.title, description: claim.description, total_amount: total,
        status: claim.status, submitted_at: submitted, ...decided, ...paid,
      }).returning('id');
      await trx('expense_claim_items').insert(claim.items.map((item) => ({
        claim_id: created.id, category_id: categoryIds[item.category], amount: item.amount, expense_date: daysAgo(item.daysAgo), description: item.description,
      })));
    });
  }
}