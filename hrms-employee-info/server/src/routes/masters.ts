import { Router, type Response } from 'express';
import { query, currentUser, type PgError } from '../db.js';
import { escapeLike } from '../filters.js';

// Generic CRUD for the Department / Designation / Location master tables.
export type MasterKind = 'departments' | 'designations' | 'locations';

const MASTERS: Record<MasterKind, { table: string; fk: string; label: string }> = {
  departments:  { table: 'departments',  fk: 'department_id',  label: 'Department' },
  designations: { table: 'designations', fk: 'designation_id', label: 'Designation' },
  locations:    { table: 'locations',    fk: 'location_id',    label: 'Location' },
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function masterRouter(kind: MasterKind) {
  const m = MASTERS[kind];
  const router = Router();
  const isDept = kind === 'departments';

  const select = `SELECT t.*, (SELECT count(*)::int FROM employees e WHERE e.${m.fk} = t.id) AS employee_count
    ${isDept ? ', p.name AS parent_name' : ''}
    FROM ${m.table} t ${isDept ? 'LEFT JOIN departments p ON p.id = t.parent_id' : ''}`;

  function validate(body: Record<string, unknown> | undefined, selfId?: number) {
    const errors: Record<string, string> = {};
    const name = String(body?.name ?? '').trim();
    const mail = String(body?.mail_alias ?? '').trim() || null;
    if (!name) errors.name = 'This field is required';
    else if (name.length > 100) errors.name = 'Maximum 100 characters';
    if (mail && !EMAIL_RE.test(mail)) errors.mail_alias = 'Enter a valid email address';
    let parent: number | null = null;
    if (isDept && body?.parent_id) {
      parent = Number(body.parent_id);
      if (!Number.isInteger(parent)) errors.parent_id = 'Invalid selection';
      else if (selfId && parent === selfId) errors.parent_id = 'A department cannot be its own parent';
    }
    return { errors, name, mail, parent };
  }

  const fail = (res: Response, e: unknown) => {
    const err = e as PgError;
    if (err.code === '23505') {
      return res.status(409).json({ message: `${m.label} already exists`, errors: { name: `This ${m.label} name already exists` } });
    }
    if (err.code === '23503') {
      return res.status(409).json({ message: `This ${m.label} is associated with employees and cannot be deleted` });
    }
    console.error(err);
    return res.status(500).json({ message: 'Something went wrong. Please try again.' });
  };

  router.get('/', async (req, res) => {
    try {
      const params: unknown[] = [];
      let where = '';
      if (typeof req.query.search === 'string' && req.query.search) {
        params.push(`%${escapeLike(req.query.search)}%`);
        where = 'WHERE t.name ILIKE $1';
      }
      const { rows } = await query(`${select} ${where} ORDER BY t.name`, params);
      res.json(rows);
    } catch (err) { fail(res, err); }
  });

  router.post('/', async (req, res) => {
    const { errors, name, mail, parent } = validate(req.body);
    if (Object.keys(errors).length) return res.status(422).json({ message: 'Please correct the highlighted fields', errors });
    try {
      const u = currentUser();
      const { rows: [r] } = isDept
        ? await query<{ id: number }>('INSERT INTO departments (name, mail_alias, parent_id, added_by, modified_by) VALUES ($1,$2,$3,$4,$4) RETURNING id', [name, mail, parent, u])
        : await query<{ id: number }>(`INSERT INTO ${m.table} (name, mail_alias, added_by, modified_by) VALUES ($1,$2,$3,$3) RETURNING id`, [name, mail, u]);
      const { rows } = await query(`${select} WHERE t.id = $1`, [r.id]);
      res.status(201).json(rows[0]);
    } catch (err) { fail(res, err); }
  });

  router.put('/:id(\\d+)', async (req, res) => {
    const id = Number(req.params.id);
    const { errors, name, mail, parent } = validate(req.body, id);
    if (Object.keys(errors).length) return res.status(422).json({ message: 'Please correct the highlighted fields', errors });
    try {
      if (isDept && parent) {
        const { rows: cyc } = await query(`WITH RECURSIVE up AS (
            SELECT id, parent_id FROM departments WHERE id = $1
            UNION SELECT d.id, d.parent_id FROM departments d JOIN up ON d.id = up.parent_id)
          SELECT 1 FROM up WHERE id = $2`, [parent, id]);
        if (cyc.length) return res.status(422).json({ message: 'Circular parent department', errors: { parent_id: 'This creates a circular hierarchy' } });
      }
      const u = currentUser();
      const { rowCount } = isDept
        ? await query('UPDATE departments SET name=$1, mail_alias=$2, parent_id=$3, modified_by=$4, modified_time=now() WHERE id=$5', [name, mail, parent, u, id])
        : await query(`UPDATE ${m.table} SET name=$1, mail_alias=$2, modified_by=$3, modified_time=now() WHERE id=$4`, [name, mail, u, id]);
      if (!rowCount) return res.status(404).json({ message: `${m.label} not found` });
      const { rows } = await query(`${select} WHERE t.id = $1`, [id]);
      res.json(rows[0]);
    } catch (err) { fail(res, err); }
  });

  router.delete('/:id(\\d+)', async (req, res) => {
    try {
      const { rowCount } = await query(`DELETE FROM ${m.table} WHERE id = $1`, [Number(req.params.id)]);
      if (!rowCount) return res.status(404).json({ message: `${m.label} not found` });
      res.json({ deleted: 1 });
    } catch (err) { fail(res, err); }
  });

  return router;
}
