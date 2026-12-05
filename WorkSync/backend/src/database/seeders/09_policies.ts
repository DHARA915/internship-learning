import type { Knex } from 'knex';

const POLICIES: [title: string, body: string][] = [
  ['Code of Conduct', '<p>Standard company code of conduct for all employees.</p><ul><li>Treat colleagues and customers with respect.</li><li>Protect company information and property.</li><li>Report concerns to HR or your manager.</li></ul>'],
  ['Leave Policy', '<p>Rules for requesting and approving leave.</p><ol><li>Request leave in WorkSync at least 3 working days in advance.</li><li>Your reporting manager approves or rejects the request.</li><li>Sick leave longer than 2 days needs a medical certificate.</li></ol>'],
  ['Work From Home Policy', '<p>Employees may work from home with their manager\'s approval.</p><p><strong>Core hours:</strong> 10:00 to 16:00, reachable on chat and phone.</p>'],
];

/** Sample policies (development only), published to everyone. Added only while there are no policies. */
export async function seed(knex: Knex): Promise<void> {
  const [{ count }] = await knex('policies').count<{ count: string }[]>('id as count');
  if (Number(count) > 0) return;
  const admin = await knex('users').where({ username: 'admin' }).first('id');
  await knex('policies').insert(POLICIES.map(([title, body]) => ({
    title, body, is_visible_to_all: true, is_published: true, published_at: knex.fn.now(), created_by: admin?.id ?? null, updated_by: admin?.id ?? null,
  })));
}
