/* eslint-disable no-console -- a command-line script reports on the console */
import { db } from '../../config/database.js';
import { seed } from '../seeders/26_project_demo.js';

/** `npm run db:reset-project`: clears every project (its members, tasks, subtasks and milestones) and writes the demo projects again, so hand-made test records are gone. */
async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('db:reset-project deletes every project and is not allowed in production');
  const before = await db('projects').count({ total: '*' }).first();
  await db.raw('truncate table subtasks, tasks, milestones, project_members, projects restart identity cascade');
  await seed(db);
  const [projects, tasks, milestones] = await Promise.all([
    db('projects').count({ total: '*' }).first(), db('tasks').count({ total: '*' }).first(), db('milestones').count({ total: '*' }).first(),
  ]);
  console.log(`Removed ${before?.total ?? 0} projects. Now ${projects?.total ?? 0} demo projects, ${tasks?.total ?? 0} tasks and ${milestones?.total ?? 0} milestones.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => void db.destroy());
