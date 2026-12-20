import type { Knex } from 'knex';
import { today } from '../../utils/date.js';

/** `base` (YYYY-MM-DD) plus/minus `days`, as YYYY-MM-DD. */
function addDays(base: string, days: number): string {
  const date = new Date(`${base}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** The employee a demo account belongs to (same lookup the Recruitment demo uses), or undefined if that account was never seeded. */
async function employeeFor(knex: Knex, name: [string, string]): Promise<{ id: number } | undefined> {
  return knex('employees').whereRaw('lower(first_name) = ?', [name[0].toLowerCase()]).whereRaw('lower(last_name) = ?', [name[1].toLowerCase()]).first('id');
}

/**
 * Project demo data (development only): four projects covering every status and both member roles — one ongoing with a manager and
 * members, one on hold, one already completed, one cancelled — with tasks of every status and priority (some with subtasks, one
 * overdue), milestones of every status, and timesheet entries logged by more than one employee across two different months, so the
 * Projects, Tasks, Board, Milestones, Timesheets and Dashboard pages and the role scopes ("own" for the manager, HR seeing all) have
 * something real to show. Written only while there are no projects at all; `npm run db:reset-project` clears the demo and writes it again.
 */
export async function seed(knex: Knex): Promise<void> {
  const already = await knex('projects').first('id');
  if (already) return;

  const admin = await knex('users').where({ username: 'admin' }).first('id');
  const createdBy = admin?.id ?? null;
  const manager = await employeeFor(knex, ['Daniel', 'Nguyen']); // the "manager" demo account: a reporting manager, for the "own" scope
  const hrExecutive = await employeeFor(knex, ['Ahmed', 'Hassan']);
  const employee = await employeeFor(knex, ['Hannah', 'Kim']);

  const project = async (input: { title: string; description: string; status: string; startDate: string | null; endDate: string | null; managers: ({ id: number } | undefined)[]; members: ({ id: number } | undefined)[] }) => {
    const [row] = await knex('projects').insert({
      title: input.title, description: input.description, status: input.status, start_date: input.startDate, end_date: input.endDate, created_by: createdBy,
    }).returning('id');
    const id = row.id as number;
    const rows = [
      ...input.managers.filter((person) => person).map((person) => ({ project_id: id, employee_id: person!.id, role: 'manager' })),
      ...input.members.filter((person) => person).map((person) => ({ project_id: id, employee_id: person!.id, role: 'member' })),
    ];
    if (rows.length) await knex('project_members').insert(rows);
    return id;
  };

  const task = async (projectId: number, input: { title: string; description?: string; status: string; priority: string; assignee?: { id: number } | undefined; dueDate: string | null }) => {
    const [row] = await knex('tasks').insert({
      project_id: projectId, title: input.title, description: input.description ?? null, status: input.status, priority: input.priority,
      assignee_id: input.assignee?.id ?? null, due_date: input.dueDate, created_by: createdBy,
    }).returning('id');
    return row.id as number;
  };
  const subtasks = async (taskId: number, items: [string, boolean][]) => {
    await knex('subtasks').insert(items.map(([title, isDone]) => ({ task_id: taskId, title, is_done: isDone })));
  };
  const milestone = async (projectId: number, input: { title: string; dueDate: string | null; status: string }) => {
    await knex('milestones').insert({ project_id: projectId, title: input.title, due_date: input.dueDate, status: input.status, created_by: createdBy });
  };
  const timesheet = async (taskId: number, loggedBy: { id: number } | undefined, date: string, hours: number, note?: string) => {
    if (!loggedBy) return;
    await knex('timesheets').insert({ task_id: taskId, employee_id: loggedBy.id, date, hours, note: note ?? null, created_by: createdBy });
  };

  const website = await project({
    title: 'Website Redesign', description: 'Refresh the public website: new design, faster pages, and a simpler careers page.', status: 'ongoing',
    startDate: addDays(today(), -20), endDate: addDays(today(), 40), managers: [manager], members: [hrExecutive, employee],
  });
  // Every status and priority once, with subtasks on two of them (one partly done, one not started), so the Board (next step) has something to show in each column.
  const design = await task(website, { title: 'Design the homepage', description: 'New layout, hero section and a simpler nav.', status: 'in_progress', priority: 'high', assignee: employee, dueDate: addDays(today(), 10) });
  await subtasks(design, [['Wireframe the layout', true], ['Pick the hero image', true], ['Review with the design lead', false]]);
  const careers = await task(website, { title: 'Rebuild the careers page', status: 'todo', priority: 'medium', assignee: hrExecutive, dueDate: addDays(today(), 25) });
  await subtasks(careers, [['List the sections to keep', false], ['Draft the new copy', false]]);
  const staging = await task(website, { title: 'Set up the staging environment', status: 'review', priority: 'medium', assignee: manager, dueDate: addDays(today(), 3) });
  await task(website, { title: 'Write the launch announcement', status: 'done', priority: 'low', assignee: employee, dueDate: addDays(today(), -2) });
  await task(website, { title: 'Audit page load speed', status: 'todo', priority: 'low', dueDate: null });
  // Still open past its due date, so the Dashboard's Overdue Tasks card and the Tasks list both have a real example.
  await task(website, { title: 'Fix broken images on the contact page', status: 'todo', priority: 'high', assignee: employee, dueDate: addDays(today(), -4) });
  // A few logged entries, by more than one employee and across two different months, so "own" scope (mine only), the HR company-wide
  // view and the Dashboard's "Hours logged by month" chart all have something real to show.
  await timesheet(design, employee, addDays(today(), -34), 3, 'Early research and competitor review');
  await timesheet(design, employee, addDays(today(), -3), 4, 'Wireframes and the hero section');
  await timesheet(design, employee, addDays(today(), -2), 2.5, 'Review feedback from the design lead');
  await timesheet(careers, hrExecutive, addDays(today(), -1), 3, 'Listed the sections to keep');
  await timesheet(staging, manager, addDays(today(), -1), 5, 'Provisioned the staging server');
  // One of each status, so the list and its quick filters have something to show.
  await milestone(website, { title: 'Design approved', dueDate: addDays(today(), -15), status: 'achieved' });
  await milestone(website, { title: 'Beta release', dueDate: addDays(today(), 20), status: 'pending' });
  await milestone(website, { title: 'Content freeze', dueDate: addDays(today(), -5), status: 'missed' });

  const mobile = await project({
    title: 'Mobile App Launch', description: 'Ship the first version of the employee mobile app (clock-in, leave requests, payslips).', status: 'on_hold',
    startDate: addDays(today(), -60), endDate: null, managers: [hrExecutive], members: [manager],
  });
  await task(mobile, { title: 'Decide the clock-in flow', status: 'in_progress', priority: 'high', assignee: hrExecutive, dueDate: null });
  await milestone(mobile, { title: 'App store submission', dueDate: addDays(today(), 45), status: 'pending' });

  const marketing = await project({
    title: 'Q4 Marketing Campaign', description: 'Plan and run the quarter-end marketing push across every channel.', status: 'completed',
    startDate: addDays(today(), -90), endDate: addDays(today(), -10), managers: [manager], members: [],
  });
  await milestone(marketing, { title: 'Campaign wrap-up report', dueDate: addDays(today(), -10), status: 'achieved' });

  await project({
    title: 'Internal Tools Revamp', description: 'Replace the internal admin tools; shelved after the Mobile App Launch took priority.', status: 'cancelled',
    startDate: addDays(today(), -70), endDate: addDays(today(), -30), managers: [hrExecutive], members: [],
  });
}
