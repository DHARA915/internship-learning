import { Router, type Request, type Response } from 'express';
import type { PoolClient } from 'pg';
import { query, withTransaction, currentUser, type PgError } from '../db.js';
import { buildFilterConditions, escapeLike, FilterError, VIEWS } from '../filters.js';
import { validateEmployee, EMPLOYEE_COLUMNS, type ChildRows } from '../validation.js';

const router = Router();

type Q = Record<string, unknown>;

const SELECT = `
  SELECT e.*,
         d.name  AS department_name,
         g.name  AS designation_name,
         l.name  AS location_name,
         CASE WHEN m.id IS NULL THEN NULL ELSE m.first_name || ' ' || m.last_name END AS reporting_manager_name,
         m.employee_id AS reporting_manager_emp_id,
         CASE WHEN e.date_of_birth IS NULL THEN NULL
              ELSE date_part('year', age(current_date, e.date_of_birth))::int END AS age,
         CASE WHEN e.date_of_joining IS NULL THEN NULL
              ELSE (SELECT date_part('year', a)::int || ' year(s) ' || date_part('month', a)::int || ' month(s)'
                    FROM age(COALESCE(e.date_of_exit, current_date), e.date_of_joining) a) END AS current_experience
  FROM employees e
  LEFT JOIN departments  d ON d.id = e.department_id
  LEFT JOIN designations g ON g.id = e.designation_id
  LEFT JOIN locations    l ON l.id = e.location_id
  LEFT JOIN employees    m ON m.id = e.reporting_manager_id`;

const SORTABLE: Record<string, string> = {
  employee_id: 'e.employee_id', first_name: 'e.first_name', last_name: 'e.last_name', nick_name: 'e.nick_name',
  email: 'e.email', department_name: 'd.name', designation_name: 'g.name', location_name: 'l.name',
  role: 'e.role', employment_type: 'e.employment_type', employee_status: 'e.employee_status',
  source_of_hire: 'e.source_of_hire', date_of_joining: 'e.date_of_joining', date_of_birth: 'e.date_of_birth',
  reporting_manager_name: 'm.first_name', gender: 'e.gender', marital_status: 'e.marital_status',
  work_phone: 'e.work_phone', personal_mobile: 'e.personal_mobile', added_time: 'e.added_time',
  modified_time: 'e.modified_time', date_of_exit: 'e.date_of_exit', added_by: 'e.added_by',
  modified_by: 'e.modified_by',
};

/** Builds WHERE clause from ?view=&search=&filters= */
function buildWhere(q: Q, params: unknown[]): string {
  const conds: string[] = [];
  const view = VIEWS[String(q.view)] || VIEWS.all;
  if (view.cond) conds.push(view.cond);
  const search = typeof q.search === 'string' ? q.search.trim() : '';
  if (search) {
    params.push(`%${escapeLike(search)}%`);
    const ph = `$${params.length}`;
    conds.push(`(e.employee_id ILIKE ${ph} OR e.first_name ILIKE ${ph} OR e.last_name ILIKE ${ph}
      OR (e.first_name || ' ' || e.last_name) ILIKE ${ph} OR e.email ILIKE ${ph} OR e.nick_name ILIKE ${ph})`);
  }
  if (q.filters) {
    let parsed: unknown;
    try { parsed = typeof q.filters === 'string' ? JSON.parse(q.filters) : q.filters; }
    catch { throw new FilterError('filters must be valid JSON'); }
    conds.push(...buildFilterConditions(parsed, params));
  }
  return conds.length ? `WHERE ${conds.join(' AND ')}` : '';
}

function orderBy(q: Q): string {
  const col = SORTABLE[String(q.sort)] || 'e.employee_id';
  const dir = String(q.order).toLowerCase() === 'desc' ? 'DESC' : 'ASC';
  return `ORDER BY ${col} ${dir} NULLS LAST, e.id ${dir}`;
}

function handleError(res: Response, e: unknown) {
  const err = e as PgError;
  if (err instanceof FilterError) return res.status(400).json({ message: err.message });
  if (err.code === '23505') {
    const field = /email/.test(err.constraint || '') ? 'email' : /employee_id/.test(err.constraint || '') ? 'employee_id' : null;
    const label = field === 'email' ? 'Email address' : 'Employee ID';
    return res.status(409).json({
      message: `${label} already exists`,
      errors: field ? { [field]: `This ${label} is already used by another employee` } : {},
    });
  }
  if (err.code === '23503') return res.status(422).json({ message: 'A selected lookup value no longer exists' });
  if (err.code === '23514') {
    const map: Record<string, [string, string]> = {
      chk_manager_not_self: ['reporting_manager_id', 'An employee cannot report to themselves'],
      chk_exit_after_join: ['date_of_exit', 'Date of exit cannot be before date of joining'],
    };
    const hit = map[err.constraint || ''];
    const m = hit ? hit[1] : 'Invalid data';
    return res.status(422).json({ message: m, errors: hit ? { [hit[0]]: m } : {} });
  }
  console.error(err);
  return res.status(500).json({ message: 'Something went wrong. Please try again.' });
}

const toIds = (v: unknown): number[] => (Array.isArray(v) ? v.map(Number).filter(Number.isInteger) : []);

// GET /api/employees?page=&per_page=&sort=&order=&view=&search=&filters=
router.get('/', async (req: Request, res: Response) => {
  try {
    const q = req.query as Q;
    const page = Math.max(1, parseInt(String(q.page), 10) || 1);
    const perPage = Math.min(200, Math.max(1, parseInt(String(q.per_page), 10) || 10));
    const params: unknown[] = [];
    const where = buildWhere(q, params);
    const countSql = `SELECT count(*)::int AS total FROM employees e
      LEFT JOIN departments d ON d.id = e.department_id
      LEFT JOIN designations g ON g.id = e.designation_id
      LEFT JOIN locations l ON l.id = e.location_id
      LEFT JOIN employees m ON m.id = e.reporting_manager_id ${where}`;
    const [count, list] = await Promise.all([
      query<{ total: number }>(countSql, params),
      query(`${SELECT} ${where} ${orderBy(q)} LIMIT ${perPage} OFFSET ${(page - 1) * perPage}`, params),
    ]);
    res.json({ data: list.rows, total: count.rows[0].total, page, per_page: perPage });
  } catch (err) { handleError(res, err); }
});

// GET /api/employees/ids?view=&search=&filters=  -> every matching id ("Select (N)" selects across pages)
router.get('/ids', async (req, res) => {
  try {
    const params: unknown[] = [];
    const where = buildWhere(req.query as Q, params);
    const { rows } = await query<{ id: number }>(`SELECT e.id FROM employees e
      LEFT JOIN departments d ON d.id = e.department_id
      LEFT JOIN designations g ON g.id = e.designation_id
      LEFT JOIN locations l ON l.id = e.location_id
      LEFT JOIN employees m ON m.id = e.reporting_manager_id ${where} ORDER BY e.id`, params);
    res.json(rows.map((r) => r.id));
  } catch (err) { handleError(res, err); }
});

// GET /api/employees/views
router.get('/views', (_req, res) => {
  res.json(Object.entries(VIEWS).map(([id, v]) => ({ id, label: v.label })));
});

// GET /api/employees/options?exclude=  -> for Reporting Manager lookups
router.get('/options', async (req, res) => {
  try {
    const params: unknown[] = [];
    let where = '';
    if (req.query.exclude) { params.push(Number(req.query.exclude)); where = 'WHERE id <> $1'; }
    const { rows } = await query(
      `SELECT id, employee_id, first_name || ' ' || last_name AS name, employee_status
       FROM employees ${where} ORDER BY first_name, last_name`, params);
    res.json(rows);
  } catch (err) { handleError(res, err); }
});

// GET /api/employees/export  (CSV of current view/filters)
router.get('/export', async (req, res) => {
  try {
    const q = req.query as Q;
    const params: unknown[] = [];
    const where = buildWhere(q, params);
    let idFilter = '';
    if (q.ids) {
      params.push(String(q.ids).split(',').map(Number).filter(Number.isInteger));
      idFilter = `${where ? ' AND' : 'WHERE'} e.id = ANY($${params.length}::int[])`;
    }
    const { rows } = await query(`${SELECT} ${where}${idFilter} ${orderBy(q)}`, params);
    const cols: [string, string][] = [
      ['Employee ID', 'employee_id'], ['First Name', 'first_name'], ['Last Name', 'last_name'],
      ['Nick Name', 'nick_name'], ['Email address', 'email'], ['Department', 'department_name'],
      ['Location', 'location_name'], ['Designation', 'designation_name'], ['Role', 'role'],
      ['Employment Type', 'employment_type'], ['Employee Status', 'employee_status'],
      ['Source of Hire', 'source_of_hire'], ['Date of Joining', 'date_of_joining'],
      ['Reporting Manager', 'reporting_manager_name'], ['Date of Birth', 'date_of_birth'],
      ['Gender', 'gender'], ['Marital Status', 'marital_status'], ['Work Phone', 'work_phone'],
      ['Personal Mobile Number', 'personal_mobile'], ['Personal Email Address', 'personal_email'],
      ['Date of Exit', 'date_of_exit'],
    ];
    const esc = (v: unknown): string => {
      if (v === null || v === undefined) return '';
      let s = String(v);
      // neutralise spreadsheet formulas, but leave phone numbers like "+91 98..." alone
      if (/^[=@\t\r]/.test(s) || /^[+-](?![\d\s()-]+$)/.test(s)) s = `'${s}`;
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csv = [cols.map((c) => c[0]).join(','), ...rows.map((r) => cols.map((c) => esc(r[c[1]])).join(','))].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="employees.csv"');
    res.send('﻿' + csv);
  } catch (err) { handleError(res, err); }
});

async function loadEmployee(id: number) {
  const { rows } = await query(`${SELECT} WHERE e.id = $1`, [id]);
  if (!rows.length) return null;
  const emp = rows[0];
  const [we, ed, dep, reportees] = await Promise.all([
    query('SELECT * FROM employee_work_experience WHERE employee_pk = $1 ORDER BY sort_order, id', [id]),
    query('SELECT * FROM employee_education WHERE employee_pk = $1 ORDER BY sort_order, id', [id]),
    query('SELECT * FROM employee_dependents WHERE employee_pk = $1 ORDER BY sort_order, id', [id]),
    query(`SELECT id, employee_id, first_name || ' ' || last_name AS name FROM employees
           WHERE reporting_manager_id = $1 ORDER BY first_name`, [id]),
  ]);
  return { ...emp, work_experience: we.rows, education: ed.rows, dependents: dep.rows, reportees: reportees.rows };
}

// GET /api/employees/:id
router.get('/:id(\\d+)', async (req, res) => {
  try {
    const emp = await loadEmployee(Number(req.params.id));
    if (!emp) return res.status(404).json({ message: 'Employee not found' });
    // previous / next record ids for record navigation
    const { rows: [nav] } = await query(`SELECT
      (SELECT id FROM employees WHERE employee_id < $1 ORDER BY employee_id DESC LIMIT 1) AS prev_id,
      (SELECT id FROM employees WHERE employee_id > $1 ORDER BY employee_id ASC LIMIT 1) AS next_id`, [emp.employee_id]);
    res.json({ ...emp, ...nav });
  } catch (err) { handleError(res, err); }
});

async function saveChildren(client: PoolClient, empPk: number, rows: ChildRows) {
  await client.query('DELETE FROM employee_work_experience WHERE employee_pk = $1', [empPk]);
  await client.query('DELETE FROM employee_education WHERE employee_pk = $1', [empPk]);
  await client.query('DELETE FROM employee_dependents WHERE employee_pk = $1', [empPk]);
  for (const [i, r] of rows.work_experience.entries()) {
    await client.query(`INSERT INTO employee_work_experience
      (employee_pk, company_name, job_title, from_date, to_date, job_description, relevant, sort_order)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [empPk, r.company_name, r.job_title, r.from_date, r.to_date, r.job_description, r.relevant, i]);
  }
  for (const [i, r] of rows.education.entries()) {
    await client.query(`INSERT INTO employee_education
      (employee_pk, institute_name, degree, specialization, date_of_completion, sort_order)
      VALUES ($1,$2,$3,$4,$5,$6)`, [empPk, r.institute_name, r.degree, r.specialization, r.date_of_completion, i]);
  }
  for (const [i, r] of rows.dependents.entries()) {
    await client.query(`INSERT INTO employee_dependents (employee_pk, name, relationship, date_of_birth, sort_order)
      VALUES ($1,$2,$3,$4,$5)`, [empPk, r.name, r.relationship, r.date_of_birth, i]);
  }
}

/** True if `managerId` is `targets` or reports (transitively) to one of them. */
async function createsCycle(managerId: number, targets: number[]): Promise<boolean> {
  const { rows } = await query(`WITH RECURSIVE up AS (
      SELECT id, reporting_manager_id FROM employees WHERE id = $1
      UNION SELECT e.id, e.reporting_manager_id FROM employees e JOIN up ON e.id = up.reporting_manager_id)
    SELECT 1 FROM up WHERE id = ANY($2::int[]) LIMIT 1`, [managerId, targets]);
  return rows.length > 0;
}

// POST /api/employees
router.post('/', async (req, res) => {
  const { data, rows, errors } = validateEmployee(req.body || {});
  if (Object.keys(errors).length) return res.status(422).json({ message: 'Please correct the highlighted fields', errors });
  try {
    const id = await withTransaction(async (client) => {
      const cols = EMPLOYEE_COLUMNS;
      const { rows: [r] } = await client.query<{ id: number }>(
        `INSERT INTO employees (${cols.join(',')}, added_by, modified_by)
         VALUES (${cols.map((_, i) => `$${i + 1}`).join(',')}, $${cols.length + 1}, $${cols.length + 1})
         RETURNING id`, [...cols.map((c) => data[c]), currentUser()]);
      await saveChildren(client, r.id, rows);
      return r.id;
    });
    res.status(201).json(await loadEmployee(id));
  } catch (err) { handleError(res, err); }
});

// PUT /api/employees/:id
router.put('/:id(\\d+)', async (req, res) => {
  const id = Number(req.params.id);
  const { data, rows, errors } = validateEmployee(req.body || {}, id);
  if (Object.keys(errors).length) return res.status(422).json({ message: 'Please correct the highlighted fields', errors });
  try {
    if (typeof data.reporting_manager_id === 'number' && await createsCycle(data.reporting_manager_id, [id])) {
      const m = 'This creates a circular reporting hierarchy';
      return res.status(422).json({ message: m, errors: { reporting_manager_id: m } });
    }
    const found = await withTransaction(async (client) => {
      const cols = EMPLOYEE_COLUMNS;
      const { rowCount } = await client.query(
        `UPDATE employees SET ${cols.map((c, i) => `${c} = $${i + 1}`).join(', ')},
           modified_by = $${cols.length + 1}, modified_time = now()
         WHERE id = $${cols.length + 2}`, [...cols.map((c) => data[c]), currentUser(), id]);
      if (!rowCount) return false;
      await saveChildren(client, id, rows);
      return true;
    });
    if (!found) return res.status(404).json({ message: 'Employee not found' });
    res.json(await loadEmployee(id));
  } catch (err) { handleError(res, err); }
});

// DELETE /api/employees/:id
router.delete('/:id(\\d+)', async (req, res) => {
  try {
    const { rowCount } = await query('DELETE FROM employees WHERE id = $1', [Number(req.params.id)]);
    if (!rowCount) return res.status(404).json({ message: 'Employee not found' });
    res.json({ deleted: 1 });
  } catch (err) { handleError(res, err); }
});

// POST /api/employees/bulk-delete { ids: [] }
router.post('/bulk-delete', async (req, res) => {
  const ids = toIds(req.body?.ids);
  if (!ids.length) return res.status(400).json({ message: 'No records selected' });
  try {
    const { rowCount } = await query('DELETE FROM employees WHERE id = ANY($1::int[])', [ids]);
    res.json({ deleted: rowCount });
  } catch (err) { handleError(res, err); }
});

// POST /api/employees/mass-update { ids: [], field, value }
const MASS_FIELDS = ['department_id', 'designation_id', 'location_id', 'reporting_manager_id', 'role',
  'employment_type', 'employee_status', 'source_of_hire'] as const;
type MassField = (typeof MASS_FIELDS)[number];

router.post('/mass-update', async (req, res) => {
  const field = req.body?.field as MassField;
  const ids = toIds(req.body?.ids);
  if (!ids.length) return res.status(400).json({ message: 'No records selected' });
  if (!MASS_FIELDS.includes(field)) return res.status(400).json({ message: 'This field cannot be mass updated' });
  // reuse single-field validation with placeholder required values
  const { data, errors } = validateEmployee({
    employee_id: 'x', first_name: 'x', last_name: 'x', email: 'x@x.x', [field]: req.body.value,
  });
  if (errors[field]) return res.status(422).json({ message: errors[field], errors });
  const value = field === 'employee_status' && req.body.value == null ? null : data[field];
  if (field === 'employee_status' && !value) return res.status(422).json({ message: 'Employee Status is required' });
  if (field === 'reporting_manager_id' && typeof value === 'number' && ids.includes(value)) {
    return res.status(422).json({ message: 'An employee cannot report to themselves' });
  }
  try {
    if (field === 'reporting_manager_id' && typeof value === 'number' && await createsCycle(value, ids)) {
      return res.status(422).json({ message: 'This creates a circular reporting hierarchy' });
    }
    const { rowCount } = await query(
      `UPDATE employees SET ${field} = $1, modified_by = $2, modified_time = now() WHERE id = ANY($3::int[])`,
      [value, currentUser(), ids]);
    res.json({ updated: rowCount });
  } catch (err) { handleError(res, err); }
});

export default router;
