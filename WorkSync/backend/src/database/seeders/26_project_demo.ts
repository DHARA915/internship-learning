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
 * Project demo data (development only): ten projects covering every status (ongoing, on hold, completed, cancelled) and both member
 * roles, around 59 tasks of every status and priority (several with subtasks, over 30 of them left overdue — Daniel Nguyen, Hannah Kim
 * and especially Dhruv Patel (about 19 tasks across the four projects he belongs to) each have a real spread across several projects, to
 * check their own tabs and the Dashboard's Overdue Tasks card), around 29 milestones of every status (Daniel's five managed projects
 * each get a couple more, for the Dashboard's Upcoming Milestones card and the Team Milestones tab), and around 61 timesheet entries
 * logged by many different employees across several months (Dhruv Patel alone logging about 28 of them) — enough real volume to test
 * pagination, filters, every role's scope and the Dashboard's monthly chart, not just confirm a screen renders. Written only while there
 * are no projects at all; `npm run db:reset-project` clears the demo and writes it again.
 */
export async function seed(knex: Knex): Promise<void> {
  const already = await knex('projects').first('id');
  if (already) return;

  const admin = await knex('users').where({ username: 'admin' }).first('id');
  const createdBy = admin?.id ?? null;
  const manager = await employeeFor(knex, ['Daniel', 'Nguyen']); // the "manager" demo account: a reporting manager, for the "own" scope
  const hrExecutive = await employeeFor(knex, ['Ahmed', 'Hassan']);
  const employee = await employeeFor(knex, ['Hannah', 'Kim']);
  // Extra employees (already seeded by 02_employees.ts), used as members, assignees and timesheet loggers for volume and variety.
  const priya = await employeeFor(knex, ['Priya', 'Raman']);
  const marcus = await employeeFor(knex, ['Marcus', 'Johnson']);
  const sofia = await employeeFor(knex, ['Sofia', 'Hernandez']);
  const wei = await employeeFor(knex, ['Wei', 'Zhang']);
  const jacob = await employeeFor(knex, ['Jacob', 'Rosenberg']);
  const aisha = await employeeFor(knex, ['Aisha', 'Okafor']);
  const liam = await employeeFor(knex, ['Liam', "O'Connor"]);
  const chloe = await employeeFor(knex, ['Chloe', 'Dubois']);
  const isabella = await employeeFor(knex, ['Isabella', 'Rossi']);
  const dhruv = await employeeFor(knex, ['Dhruv', 'Patel']);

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
    startDate: addDays(today(), -20), endDate: addDays(today(), 40), managers: [manager], members: [hrExecutive, employee, priya, dhruv],
  });
  // Every status and priority once, with subtasks on two of them (one partly done, one not started), so the Board has something to show in each column.
  const design = await task(website, { title: 'Design the homepage', description: 'New layout, hero section and a simpler nav.', status: 'in_progress', priority: 'high', assignee: employee, dueDate: addDays(today(), 10) });
  await subtasks(design, [['Wireframe the layout', true], ['Pick the hero image', true], ['Review with the design lead', false]]);
  const careers = await task(website, { title: 'Rebuild the careers page', status: 'todo', priority: 'medium', assignee: hrExecutive, dueDate: addDays(today(), 25) });
  await subtasks(careers, [['List the sections to keep', false], ['Draft the new copy', false]]);
  const staging = await task(website, { title: 'Set up the staging environment', status: 'review', priority: 'medium', assignee: manager, dueDate: addDays(today(), 3) });
  await task(website, { title: 'Write the launch announcement', status: 'done', priority: 'low', assignee: employee, dueDate: addDays(today(), -2) });
  await task(website, { title: 'Audit page load speed', status: 'todo', priority: 'low', assignee: priya, dueDate: null });
  // Still open past its due date, so the Dashboard's Overdue Tasks card and the Tasks list both have a real example.
  await task(website, { title: 'Fix broken images on the contact page', status: 'todo', priority: 'high', assignee: employee, dueDate: addDays(today(), -4) });
  // More overdue work for Daniel, Dhruv and Hannah, so each has real volume to check in their own tabs and the Dashboard.
  await task(website, { title: 'Fix mobile nav overlap', status: 'todo', priority: 'high', assignee: manager, dueDate: addDays(today(), -6) });
  await task(website, { title: 'Update footer links', status: 'in_progress', priority: 'low', assignee: manager, dueDate: addDays(today(), -9) });
  const qaSafari = await task(website, { title: 'QA the homepage on Safari', status: 'todo', priority: 'medium', assignee: dhruv, dueDate: addDays(today(), -3) });
  const translateCareers = await task(website, { title: 'Translate careers page copy', status: 'todo', priority: 'low', assignee: dhruv, dueDate: addDays(today(), -11) });
  const heroSpacing = await task(website, { title: 'Polish mobile hero spacing', status: 'todo', priority: 'low', assignee: employee, dueDate: addDays(today(), -1) });
  await task(website, { title: 'Fix broken anchor links', status: 'in_progress', priority: 'medium', assignee: employee, dueDate: addDays(today(), -10) });
  // More tasks and timesheets for Dhruv Patel, across every project he belongs to.
  const imageCompression = await task(website, { title: 'Optimize image compression pipeline', status: 'in_progress', priority: 'medium', assignee: dhruv, dueDate: addDays(today(), -4) });
  const lighthouseCi = await task(website, { title: 'Set up Lighthouse CI checks', status: 'todo', priority: 'low', assignee: dhruv, dueDate: addDays(today(), 15) });
  const metaTags = await task(website, { title: 'Fix duplicate meta tags', status: 'review', priority: 'medium', assignee: dhruv, dueDate: addDays(today(), -2) });
  // Logged entries by more than one employee and across several months, so "own" scope, the HR company-wide view and the Dashboard's chart all have volume.
  await timesheet(design, employee, addDays(today(), -34), 3, 'Early research and competitor review');
  await timesheet(design, employee, addDays(today(), -3), 4, 'Wireframes and the hero section');
  await timesheet(design, employee, addDays(today(), -2), 2.5, 'Review feedback from the design lead');
  await timesheet(careers, hrExecutive, addDays(today(), -1), 3, 'Listed the sections to keep');
  await timesheet(careers, hrExecutive, addDays(today(), -36), 2, 'First pass on which sections to keep');
  await timesheet(staging, manager, addDays(today(), -1), 5, 'Provisioned the staging server');
  await timesheet(staging, manager, addDays(today(), -2), 3, 'DNS and certificate setup');
  await timesheet(staging, manager, addDays(today(), -40), 4, 'Reviewed server costs');
  await timesheet(qaSafari, dhruv, addDays(today(), -3), 3, 'Ran through every page on Safari 17');
  await timesheet(translateCareers, dhruv, addDays(today(), -60), 2, 'First pass on French translation');
  await timesheet(heroSpacing, employee, addDays(today(), -1), 1.5, 'Adjusted spacing tokens');
  await timesheet(design, employee, addDays(today(), -55), 2, 'Early moodboard review');
  await timesheet(imageCompression, dhruv, addDays(today(), -3), 3, 'Tuned JPEG/WebP compression settings');
  await timesheet(imageCompression, dhruv, addDays(today(), -45), 2, 'Benchmarked compression libraries');
  await timesheet(lighthouseCi, dhruv, addDays(today(), -10), 2.5, 'Wired up Lighthouse CI in the pipeline');
  await timesheet(lighthouseCi, dhruv, addDays(today(), -70), 1.5, 'Evaluated CI options');
  await timesheet(metaTags, dhruv, addDays(today(), -2), 1, 'Found duplicate og:title tags');
  await timesheet(metaTags, dhruv, addDays(today(), -20), 2, 'Audited meta tags across templates');
  await milestone(website, { title: 'Design approved', dueDate: addDays(today(), -15), status: 'achieved' });
  await milestone(website, { title: 'Beta release', dueDate: addDays(today(), 20), status: 'pending' });
  await milestone(website, { title: 'Content freeze', dueDate: addDays(today(), -5), status: 'missed' });
  await milestone(website, { title: 'Launch marketing assets ready', dueDate: addDays(today(), 30), status: 'pending' });
  await milestone(website, { title: 'Accessibility audit passed', dueDate: addDays(today(), 45), status: 'pending' });
  await milestone(website, { title: 'SEO migration complete', dueDate: addDays(today(), -1), status: 'achieved' });

  const mobile = await project({
    title: 'Mobile App Launch', description: 'Ship the first version of the employee mobile app (clock-in, leave requests, payslips).', status: 'on_hold',
    startDate: addDays(today(), -60), endDate: null, managers: [hrExecutive], members: [manager, marcus],
  });
  await task(mobile, { title: 'Decide the clock-in flow', status: 'in_progress', priority: 'high', assignee: hrExecutive, dueDate: null });
  await task(mobile, { title: 'Design the leave request screen', status: 'todo', priority: 'medium', assignee: marcus, dueDate: addDays(today(), 18) });
  await task(mobile, { title: 'Set up push notifications', status: 'todo', priority: 'high', assignee: hrExecutive, dueDate: addDays(today(), -6) });
  const offlineSync = await task(mobile, { title: 'Spike: offline sync', status: 'done', priority: 'low', assignee: marcus, dueDate: addDays(today(), -14) });
  await timesheet(offlineSync, marcus, addDays(today(), -12), 2, 'Explored offline-first storage options');
  await milestone(mobile, { title: 'App store submission', dueDate: addDays(today(), 45), status: 'pending' });
  await milestone(mobile, { title: 'Beta testing complete', dueDate: addDays(today(), 25), status: 'pending' });

  const marketing = await project({
    title: 'Q4 Marketing Campaign', description: 'Plan and run the quarter-end marketing push across every channel.', status: 'completed',
    startDate: addDays(today(), -90), endDate: addDays(today(), -10), managers: [manager], members: [],
  });
  await task(marketing, { title: 'Finalize campaign budget', status: 'done', priority: 'medium', assignee: manager, dueDate: addDays(today(), -85) });
  await milestone(marketing, { title: 'Campaign wrap-up report', dueDate: addDays(today(), -10), status: 'achieved' });
  await milestone(marketing, { title: 'Post-campaign retrospective', dueDate: addDays(today(), -8), status: 'achieved' });

  const internalTools = await project({
    title: 'Internal Tools Revamp', description: 'Replace the internal admin tools; shelved after the Mobile App Launch took priority.', status: 'cancelled',
    startDate: addDays(today(), -70), endDate: addDays(today(), -30), managers: [hrExecutive], members: [],
  });
  await task(internalTools, { title: 'Audit current tools', status: 'done', priority: 'low', assignee: hrExecutive, dueDate: addDays(today(), -65) });
  await milestone(internalTools, { title: 'Requirements signed off', dueDate: addDays(today(), -60), status: 'missed' });

  const portal = await project({
    title: 'Customer Portal Upgrade', description: 'Give customers a dashboard for invoices, payment history and support tickets.', status: 'ongoing',
    startDate: addDays(today(), -30), endDate: addDays(today(), 60), managers: [manager], members: [employee, sofia, wei, dhruv],
  });
  const portalDashboard = await task(portal, { title: 'Build customer dashboard', description: 'The landing page once a customer signs in.', status: 'in_progress', priority: 'high', assignee: employee, dueDate: addDays(today(), 14) });
  await subtasks(portalDashboard, [['Wire up the invoices tab', true], ['Wire up the support tickets tab', false]]);
  await task(portal, { title: 'Add payment history view', status: 'todo', priority: 'medium', assignee: sofia, dueDate: addDays(today(), 21) });
  await task(portal, { title: 'Fix login redirect bug', status: 'done', priority: 'low', assignee: wei, dueDate: addDays(today(), -8) });
  // More overdue work for Daniel, Dhruv and Hannah.
  const invoiceRounding = await task(portal, { title: 'Resolve invoice rounding bug', status: 'todo', priority: 'high', assignee: manager, dueDate: addDays(today(), -3) });
  const ticketExport = await task(portal, { title: 'Add support ticket export', status: 'review', priority: 'medium', assignee: manager, dueDate: addDays(today(), -7) });
  const csvExport = await task(portal, { title: 'Add CSV export for invoices', status: 'in_progress', priority: 'high', assignee: dhruv, dueDate: addDays(today(), -6) });
  const ticketPagination = await task(portal, { title: 'Fix pagination on tickets tab', status: 'todo', priority: 'medium', assignee: dhruv, dueDate: addDays(today(), -2) });
  await task(portal, { title: 'Add empty states to dashboard', status: 'todo', priority: 'medium', assignee: employee, dueDate: addDays(today(), -5) });
  const a11yPass = await task(portal, { title: 'Accessibility pass on invoices tab', status: 'review', priority: 'high', assignee: employee, dueDate: addDays(today(), -9) });
  // More tasks and timesheets for Dhruv Patel.
  const darkMode = await task(portal, { title: 'Add dark mode toggle', status: 'todo', priority: 'low', assignee: dhruv, dueDate: addDays(today(), 20) });
  const apiTests = await task(portal, { title: 'Write API integration tests', status: 'in_progress', priority: 'high', assignee: dhruv, dueDate: addDays(today(), -5) });
  const timezoneBug = await task(portal, { title: 'Fix timezone display bug', status: 'todo', priority: 'medium', assignee: dhruv, dueDate: addDays(today(), -1) });
  await timesheet(portalDashboard, employee, addDays(today(), -5), 4, 'Invoices tab layout and data binding');
  await timesheet(portalDashboard, sofia, addDays(today(), -4), 3, 'Styled the support tickets tab');
  await timesheet(portalDashboard, employee, addDays(today(), -40), 2, 'Initial dashboard wireframe');
  await timesheet(portalDashboard, employee, addDays(today(), -70), 3, 'Explored chart library options');
  await timesheet(invoiceRounding, manager, addDays(today(), -2), 2.5, 'Reproduced the rounding issue');
  await timesheet(ticketExport, manager, addDays(today(), -8), 3, 'Scoped the export file format');
  await timesheet(csvExport, dhruv, addDays(today(), -5), 4, 'Built the CSV export endpoint');
  await timesheet(ticketPagination, dhruv, addDays(today(), -1), 2, 'Found the off-by-one in page size');
  await timesheet(a11yPass, employee, addDays(today(), -8), 4, 'Ran axe audits and fixed contrast issues');
  await timesheet(darkMode, dhruv, addDays(today(), -6), 3, 'Built the dark mode toggle component');
  await timesheet(darkMode, dhruv, addDays(today(), -55), 2, 'Drafted the dark palette');
  await timesheet(apiTests, dhruv, addDays(today(), -4), 4, 'Wrote integration tests for the invoices endpoint');
  await timesheet(apiTests, dhruv, addDays(today(), -35), 3, 'Set up the test harness');
  await timesheet(timezoneBug, dhruv, addDays(today(), -1), 2, 'Reproduced the timezone offset bug');
  await timesheet(timezoneBug, dhruv, addDays(today(), -25), 1.5, 'Investigated server vs. client timezones');
  await milestone(portal, { title: 'Dashboard launch', dueDate: addDays(today(), 35), status: 'pending' });
  await milestone(portal, { title: 'Payment integration complete', dueDate: addDays(today(), -3), status: 'achieved' });
  await milestone(portal, { title: 'User acceptance testing', dueDate: addDays(today(), 50), status: 'pending' });
  await milestone(portal, { title: 'Security review passed', dueDate: addDays(today(), 40), status: 'pending' });
  await milestone(portal, { title: 'Beta customers onboarded', dueDate: addDays(today(), -6), status: 'missed' });

  const gateway = await project({
    title: 'API Gateway Migration', description: 'Move every service behind the new API gateway for rate limiting and centralised auth.', status: 'ongoing',
    startDate: addDays(today(), -25), endDate: addDays(today(), 55), managers: [hrExecutive], members: [jacob, marcus],
  });
  const migrateAuth = await task(gateway, { title: 'Migrate auth service', status: 'review', priority: 'high', assignee: jacob, dueDate: addDays(today(), 8) });
  await task(gateway, { title: 'Write migration runbook', status: 'todo', priority: 'medium', assignee: marcus, dueDate: addDays(today(), 16) });
  await task(gateway, { title: 'Load test new gateway', status: 'todo', priority: 'high', assignee: jacob, dueDate: addDays(today(), -7) });
  await timesheet(migrateAuth, jacob, addDays(today(), -6), 5, 'Ported the token validation middleware');
  await timesheet(migrateAuth, jacob, addDays(today(), -42), 3, 'Spike: gateway auth plugin options');
  await timesheet(migrateAuth, marcus, addDays(today(), -20), 3, 'Reviewed the migration plan');
  await timesheet(migrateAuth, jacob, addDays(today(), -5), 4, 'Wired up the new rate limiter');
  await milestone(gateway, { title: 'Migration complete', dueDate: addDays(today(), 40), status: 'pending' });
  await milestone(gateway, { title: 'Load testing passed', dueDate: addDays(today(), -2), status: 'missed' });

  const warehouse = await project({
    title: 'Data Warehouse Build', description: 'Stand up a company-wide data warehouse for cross-module reporting.', status: 'on_hold',
    startDate: addDays(today(), -45), endDate: null, managers: [manager], members: [priya, aisha, dhruv],
  });
  await task(warehouse, { title: 'Design schema', status: 'done', priority: 'medium', assignee: priya, dueDate: addDays(today(), -30) });
  const etlPipeline = await task(warehouse, { title: 'Set up ETL pipeline', status: 'in_progress', priority: 'high', assignee: aisha, dueDate: addDays(today(), 12) });
  await timesheet(etlPipeline, aisha, addDays(today(), -8), 6, 'Built the first extraction job');
  await timesheet(etlPipeline, priya, addDays(today(), -45), 4, 'Schema design workshop');
  // More overdue work for Daniel, Dhruv and Hannah.
  await task(warehouse, { title: 'Document ETL retry logic', status: 'todo', priority: 'medium', assignee: manager, dueDate: addDays(today(), -12) });
  const indexTables = await task(warehouse, { title: 'Index large fact tables', status: 'review', priority: 'high', assignee: dhruv, dueDate: addDays(today(), -8) });
  await task(warehouse, { title: 'Write data dictionary', status: 'todo', priority: 'low', assignee: dhruv, dueDate: addDays(today(), -14) });
  const nightlyLoad = await task(warehouse, { title: 'Validate nightly load job', status: 'todo', priority: 'high', assignee: employee, dueDate: addDays(today(), -3) });
  await timesheet(indexTables, dhruv, addDays(today(), -7), 6, 'Added covering indexes to the fact tables');
  await timesheet(nightlyLoad, employee, addDays(today(), -2), 3, "Checked yesterday's load logs");
  // More tasks and timesheets for Dhruv Patel.
  const dataQuality = await task(warehouse, { title: 'Add data quality checks', status: 'in_progress', priority: 'high', assignee: dhruv, dueDate: addDays(today(), 10) });
  const aggQueries = await task(warehouse, { title: 'Optimize slow aggregation queries', status: 'todo', priority: 'medium', assignee: dhruv, dueDate: addDays(today(), -6) });
  const accessLogging = await task(warehouse, { title: 'Set up warehouse access logging', status: 'review', priority: 'low', assignee: dhruv, dueDate: addDays(today(), -2) });
  await timesheet(dataQuality, dhruv, addDays(today(), -5), 5, 'Added null and range checks to the load job');
  await timesheet(dataQuality, dhruv, addDays(today(), -65), 3, 'Scoped the data quality rules');
  await timesheet(aggQueries, dhruv, addDays(today(), -4), 4.5, 'Rewrote the monthly rollup query');
  await timesheet(aggQueries, dhruv, addDays(today(), -50), 2, 'Profiled the slow queries');
  await timesheet(accessLogging, dhruv, addDays(today(), -2), 2, 'Added query audit logging');
  await timesheet(accessLogging, dhruv, addDays(today(), -30), 1.5, 'Reviewed access logging requirements');
  await milestone(warehouse, { title: 'Schema finalized', dueDate: addDays(today(), -28), status: 'achieved' });
  await milestone(warehouse, { title: 'Pipeline live', dueDate: addDays(today(), 30), status: 'pending' });
  await milestone(warehouse, { title: 'Data governance policy approved', dueDate: addDays(today(), 55), status: 'pending' });
  await milestone(warehouse, { title: 'First reporting dashboard live', dueDate: addDays(today(), 70), status: 'pending' });

  const security = await project({
    title: 'Security Audit 2026', description: 'Yearly third-party penetration test and remediation of every finding.', status: 'completed',
    startDate: addDays(today(), -75), endDate: addDays(today(), -15), managers: [hrExecutive], members: [employee],
  });
  const pentestReport = await task(security, { title: 'Penetration test report', status: 'done', priority: 'high', assignee: employee, dueDate: addDays(today(), -60) });
  await task(security, { title: 'Patch critical vulnerabilities', status: 'done', priority: 'high', assignee: hrExecutive, dueDate: addDays(today(), -50) });
  await timesheet(pentestReport, employee, addDays(today(), -62), 8, 'Reviewed the external findings');
  await timesheet(pentestReport, hrExecutive, addDays(today(), -48), 6, 'Coordinated the remediation plan');
  await timesheet(pentestReport, employee, addDays(today(), -65), 5, 'Cross-referenced findings with the OWASP checklist');
  await milestone(security, { title: 'Audit report delivered', dueDate: addDays(today(), -60), status: 'achieved' });
  await milestone(security, { title: 'All patches applied', dueDate: addDays(today(), -20), status: 'achieved' });

  const wellness = await project({
    title: 'Employee Wellness App', description: 'A small app for mental-health resources, meditation sessions and wellness challenges.', status: 'ongoing',
    startDate: addDays(today(), -15), endDate: addDays(today(), 75), managers: [manager], members: [employee, chloe, liam, dhruv],
  });
  await task(wellness, { title: 'Design onboarding flow', status: 'todo', priority: 'medium', assignee: chloe, dueDate: addDays(today(), 22) });
  const meditationModule = await task(wellness, { title: 'Build meditation module', status: 'in_progress', priority: 'low', assignee: liam, dueDate: addDays(today(), 19) });
  const integrateHr = await task(wellness, { title: 'Integrate with HR system', status: 'todo', priority: 'high', assignee: manager, dueDate: addDays(today(), -3) });
  await timesheet(meditationModule, liam, addDays(today(), -7), 2, 'Audio player prototype');
  await timesheet(meditationModule, chloe, addDays(today(), -9), 3.5, 'Collected the first meditation scripts');
  // More overdue work for Daniel, Dhruv and Hannah.
  const vendorContract = await task(wellness, { title: 'Finalize vendor contract', status: 'todo', priority: 'high', assignee: manager, dueDate: addDays(today(), -2) });
  await task(wellness, { title: 'Set up push reminders', status: 'in_progress', priority: 'medium', assignee: manager, dueDate: addDays(today(), -5) });
  const localize = await task(wellness, { title: 'Localize onboarding flow', status: 'todo', priority: 'medium', assignee: dhruv, dueDate: addDays(today(), -3) });
  await task(wellness, { title: 'Record onboarding walkthrough video', status: 'todo', priority: 'low', assignee: employee, dueDate: addDays(today(), -13) });
  await task(wellness, { title: 'User-test meditation module', status: 'in_progress', priority: 'medium', assignee: employee, dueDate: addDays(today(), -6) });
  await timesheet(integrateHr, manager, addDays(today(), -20), 5, 'Mapped HR API endpoints');
  await timesheet(integrateHr, manager, addDays(today(), -50), 2, 'Initial scoping call with HR team');
  await timesheet(vendorContract, manager, addDays(today(), -1), 3, 'Reviewed contract redlines');
  await timesheet(localize, dhruv, addDays(today(), -30), 3.5, 'Set up the i18n strings file');
  // More tasks and timesheets for Dhruv Patel.
  const leaderboard = await task(wellness, { title: 'Add wellness challenge leaderboard', status: 'todo', priority: 'medium', assignee: dhruv, dueDate: addDays(today(), 18) });
  const notifTiming = await task(wellness, { title: 'Fix notification timing bug', status: 'in_progress', priority: 'high', assignee: dhruv, dueDate: addDays(today(), -4) });
  const translateListing = await task(wellness, { title: 'Translate app store listing', status: 'todo', priority: 'low', assignee: dhruv, dueDate: addDays(today(), -8) });
  await timesheet(leaderboard, dhruv, addDays(today(), -7), 3, 'Built the leaderboard ranking logic');
  await timesheet(leaderboard, dhruv, addDays(today(), -42), 2, 'Designed the leaderboard schema');
  await timesheet(notifTiming, dhruv, addDays(today(), -3), 2, 'Fixed the reminder scheduling bug');
  await timesheet(translateListing, dhruv, addDays(today(), -15), 2.5, 'Translated the App Store listing copy');
  await milestone(wellness, { title: 'MVP launch', dueDate: addDays(today(), 60), status: 'pending' });
  await milestone(wellness, { title: 'User testing complete', dueDate: addDays(today(), -4), status: 'missed' });
  await milestone(wellness, { title: 'Wellness challenge pilot', dueDate: addDays(today(), 25), status: 'pending' });
  await milestone(wellness, { title: 'Mental health partner signed', dueDate: addDays(today(), -10), status: 'achieved' });

  const vendorPortal = await project({
    title: 'Vendor Portal Sunset', description: 'Decommission the legacy vendor portal once every vendor has moved to email invoicing.', status: 'cancelled',
    startDate: addDays(today(), -50), endDate: addDays(today(), -5), managers: [hrExecutive], members: [isabella],
  });
  await task(vendorPortal, { title: 'Notify vendors of sunset', status: 'done', priority: 'medium', assignee: isabella, dueDate: addDays(today(), -40) });
  await milestone(vendorPortal, { title: 'Final data migration', dueDate: addDays(today(), -10), status: 'missed' });
}
