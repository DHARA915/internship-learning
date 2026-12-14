/* eslint-disable no-console -- a command-line script reports on the console */
import { db } from '../../config/database.js';
import { seed } from '../seeders/24_recruitment_demo.js';

/**
 * `npm run db:reset-recruitment`: clears every open job, recruitment and candidate (and everything that hangs off them — stages, stage
 * managers, recruitment managers, candidate notes, skill-zone entries and stage history) and writes the demo recruitments again, so
 * hand-made test jobs/candidates are gone. Sources, rejection reasons, stage templates and skill zones (Recruitment → Configuration)
 * stay as they are.
 */
async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('db:reset-recruitment deletes every open job, recruitment and candidate and is not allowed in production');
  const before = await db('open_jobs').count({ total: '*' }).first();
  await db.raw('truncate table candidates, recruitment_managers, recruitment_stages, recruitments, open_jobs restart identity cascade');
  await seed(db);
  const [jobs, recruitments, candidates] = await Promise.all([
    db('open_jobs').count({ total: '*' }).first(),
    db('recruitments').count({ total: '*' }).first(),
    db('candidates').count({ total: '*' }).first(),
  ]);
  console.log(`Removed ${before?.total ?? 0} open jobs. Now ${jobs?.total ?? 0} demo jobs, ${recruitments?.total ?? 0} recruitments and ${candidates?.total ?? 0} candidates.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => void db.destroy());
