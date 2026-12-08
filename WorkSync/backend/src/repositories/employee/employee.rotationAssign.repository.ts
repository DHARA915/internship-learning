import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { applyEmployeeScope } from '../access/access.scope.js';
import type { ScopeCtx } from '../../types/access/access.types.js';
import type { RotationAssignRow, RotationKind } from '../../types/employee/employee.rotationAssign.types.js';
import type { RotationRule } from '../../utils/rotation.js';
import type { RotationAssignQuery } from '../../validators/employee/employee.rotationAssign.validator.js';

/** Everything that differs between Rotating Shift Assign and Rotating Work Type Assign. */
export const KINDS = {
  shift: {
    table: 'rotating_shift_assigns', rotation: 'rotating_shifts', steps: 'rotating_shift_steps', parent: 'rotating_shift_id',
    ref: 'shift_id', refTable: 'shifts', requests: 'shift_requests', comments: 'shift_request_comments', noun: 'shift', title: 'Rotating Shift', requestTitle: 'shift request',
  },
  work_type: {
    table: 'rotating_work_type_assigns', rotation: 'rotating_work_types', steps: 'rotating_work_type_steps', parent: 'rotating_work_type_id',
    ref: 'work_type_id', refTable: 'work_types', requests: 'work_type_requests', comments: 'work_type_request_comments', noun: 'work type', title: 'Rotating Work Type', requestTitle: 'work type request',
  },
} as const;
export type KindConfig = (typeof KINDS)[RotationKind];

const NAME = (a: string) => `trim(${a}.first_name || ' ' || coalesce(${a}.last_name, ''))`;
const WORK_FILTERS = ['company_id', 'department_id', 'job_position_id', 'job_role_id', 'shift_id', 'work_type_id', 'reporting_manager_id'] as const;

const base = (k: KindConfig) => db(`${k.table} as a`)
  .join('employees as e', 'e.id', 'a.employee_id')
  .leftJoin('employee_work_info as w', 'w.employee_id', 'e.id')
  .leftJoin('departments as d', 'd.id', 'w.department_id')
  .leftJoin('job_positions as j', 'j.id', 'w.job_position_id')
  .join(`${k.rotation} as r`, 'r.id', 'a.rotation_id');

const columns = (k: KindConfig) => [
  'a.id',
  db.raw(`json_build_object('id', e.id, 'name', ${NAME('e')}, 'badge_id', e.badge_id, 'photo_url', e.photo_url, 'is_active', e.is_active,
    'department', d.name, 'job_position', j.name) as employee`),
  db.raw(`json_build_object('id', r.id, 'name', r.name, 'steps', coalesce((
    select json_agg(json_build_object('id', t.id, 'name', t.name) order by st.position)
    from ${k.steps} st join ${k.refTable} t on t.id = st.${k.ref} where st.${k.parent} = r.id), '[]'::json)) as rotation`),
  db.raw("to_char(a.start_date, 'YYYY-MM-DD') as start_date"), 'a.based_on', 'a.rotate_after_days', 'a.rotate_every', 'a.is_active',
  db.raw("to_char(a.archived_on, 'YYYY-MM-DD') as archived_on"), 'a.created_at',
];

/** Rotating Shift Assign / Rotating Work Type Assign (one repository, `kind` picks the tables). */
export const rotationAssignRepository = {
  transaction: <T>(fn: (trx: Knex.Transaction) => Promise<T>) => db.transaction(fn),

  async list(kind: RotationKind, f: RotationAssignQuery, ctx: ScopeCtx): Promise<RotationAssignRow[]> {
    const k = KINDS[kind];
    const q = applyEmployeeScope(base(k).select(...columns(k)), 'a.employee_id', ctx);
    if (f.status) q.where('a.is_active', f.status === 'active');
    if (f.view === 'mine') q.where('a.employee_id', ctx.employeeId ?? 0);
    if (f.view === 'team' && ctx.employeeId) q.whereNot('a.employee_id', ctx.employeeId);
    if (f.search) {
      const like = `%${f.search}%`;
      q.where((w) => w.whereRaw(`${NAME('e')} ilike ?`, [like]).orWhereILike('e.badge_id', like).orWhereILike('r.name', like));
    }
    if (f.name_or_badge) {
      const like = `%${f.name_or_badge}%`;
      q.where((w) => w.whereRaw(`${NAME('e')} ilike ?`, [like]).orWhereILike('e.badge_id', like));
    }
    if (f.employee_id?.length) q.whereIn('a.employee_id', f.employee_id);
    if (f.rotation_id?.length) q.whereIn('a.rotation_id', f.rotation_id);
    if (f.based_on) q.where('a.based_on', f.based_on);
    for (const w of WORK_FILTERS) if (f[w]) q.where(`w.${w}`, f[w]!);
    const sortCol = { employee: db.raw(NAME('e')), rotation: 'r.name', start_date: 'a.start_date', created: 'a.id' }[f.sort];
    return q.orderBy([{ column: sortCol as string, order: f.order }, { column: 'a.id', order: 'desc' }]);
  },

  async findById(kind: RotationKind, id: number, ctx: ScopeCtx): Promise<RotationAssignRow | undefined> {
    const k = KINDS[kind];
    return applyEmployeeScope(base(k).where('a.id', id), 'a.employee_id', ctx).first(...columns(k));
  },

  /** Every active assignment that has started (for the daily sync), with its employee's state. */
  async started(kind: RotationKind, today: string): Promise<RotationAssignRow[]> {
    const k = KINDS[kind];
    return base(k).select(...columns(k)).where('a.is_active', true).where('a.start_date', '<=', today).where('e.is_active', true);
  },

  /** What the daily sync needs for one assignment: its rule, its employee's state and the rotation's step ids in order. */
  async forApply(kind: RotationKind, id: number, trx: Knex | Knex.Transaction = db) {
    const k = KINDS[kind];
    return trx(`${k.table} as a`).join('employees as e', 'e.id', 'a.employee_id').join(`${k.rotation} as r`, 'r.id', 'a.rotation_id').where('a.id', id)
      .first(trx.raw("to_char(a.start_date, 'YYYY-MM-DD') as start_date"), 'a.based_on', 'a.rotate_after_days', 'a.rotate_every', 'a.is_active',
        'e.id as employee_id', 'e.is_active as employee_active',
        trx.raw(`coalesce((select array_agg(st.${k.ref} order by st.position) from ${k.steps} st where st.${k.parent} = r.id), '{}') as steps`)) as Promise<
      { start_date: string; based_on: RotationRule['based_on']; rotate_after_days: number | null; rotate_every: string | null; is_active: boolean; employee_id: number; employee_active: boolean; steps: number[] } | undefined>;
  },

  async raw(kind: RotationKind, id: number, trx: Knex = db) {
    return trx(KINDS[kind].table).where({ id }).first();
  },

  /** The employee's active assignment, if any (optionally ignoring one id). */
  async activeFor(kind: RotationKind, employeeId: number, exceptId?: number): Promise<RotationAssignRow | undefined> {
    const k = KINDS[kind];
    const q = base(k).where({ 'a.employee_id': employeeId, 'a.is_active': true });
    if (exceptId) q.whereNot('a.id', exceptId);
    return q.first(...columns(k));
  },

  /**
   * An approved shift / work type request of the employee (or, for shifts, a swap they are in) that has not finished: it is
   * committed, so a rotation would clash with it. A permanent one stops counting once applied. (Pending ones don't block:
   * assigning the rotation closes them, see closePending.)
   */
  async openRequest(kind: RotationKind, employeeId: number, today: string): Promise<{ id: number; status: string; requested_date: string } | undefined> {
    const k = KINDS[kind];
    const q = db(`${k.requests} as r`).where((w) => {
      w.where('r.employee_id', employeeId);
      if (kind === 'shift') w.orWhere('r.reallocate_to', employeeId);
    }).where('r.status', 'approved').where('r.reverted', false).whereNot((y) => y.where({ 'r.is_permanent': true, 'r.applied': true }))
      .where((w) => w.where('r.is_permanent', true).orWhere('r.requested_till', '>=', today))
      .orderBy('r.requested_date');
    return q.first('r.id', 'r.status', db.raw("to_char(r.requested_date, 'YYYY-MM-DD') as requested_date"));
  },

  /** Pending requests the employee (or swap partner) has that are still waiting for a decision. */
  async pendingRequestIds(kind: RotationKind, employeeId: number, today: string, trx: Knex | Knex.Transaction = db): Promise<number[]> {
    const k = KINDS[kind];
    return trx(`${k.requests} as r`).where((w) => {
      w.where('r.employee_id', employeeId);
      if (kind === 'shift') w.orWhere('r.reallocate_to', employeeId);
    }).where('r.status', 'requested').where((w) => w.where('r.is_permanent', true).orWhere('r.requested_till', '>=', today)).pluck('r.id') as Promise<number[]>;
  },

  /** Closes pending requests (status canceled) and leaves a comment saying why. */
  async closeRequests(kind: RotationKind, ids: number[], userId: number | null, note: string, trx: Knex | Knex.Transaction) {
    if (!ids.length) return;
    const k = KINDS[kind];
    await trx(k.requests).whereIn('id', ids).where('status', 'requested')
      .update({ status: 'canceled', decided_by: userId, decided_at: trx.fn.now(), updated_at: trx.fn.now() });
    await trx(k.comments).insert(ids.map((request_id) => ({ request_id, user_id: userId, comment: note })));
  },

  async employee(id: number): Promise<{ id: number; name: string; is_active: boolean } | undefined> {
    return db('employees as e').where('e.id', id).first('e.id', db.raw(`${NAME('e')} as name`), 'e.is_active');
  },

  async rotation(kind: RotationKind, id: number): Promise<{ id: number; name: string; steps: number } | undefined> {
    const k = KINDS[kind];
    return db(`${k.rotation} as r`).where('r.id', id)
      .first('r.id', 'r.name', db.raw(`(select count(*)::int from ${k.steps} s where s.${k.parent} = r.id) as steps`));
  },

  async create(kind: RotationKind, row: Record<string, unknown>, trx: Knex): Promise<number> {
    const [r] = await trx(KINDS[kind].table).insert(row).returning('id');
    return (r as { id: number }).id;
  },

  async update(kind: RotationKind, id: number, row: Record<string, unknown>, trx: Knex = db) {
    await trx(KINDS[kind].table).where({ id }).update({ ...row, updated_at: trx.fn.now() });
  },

  async remove(kind: RotationKind, ids: number[]) {
    return db(KINDS[kind].table).whereIn('id', ids).del();
  },

  /** Sets the employee's shift / work type in their work info (creates the row when missing). */
  async setWork(kind: RotationKind, employeeId: number, itemId: number, trx: Knex | Knex.Transaction = db) {
    const col = KINDS[kind].ref;
    const n = await trx('employee_work_info').where({ employee_id: employeeId }).whereRaw('?? is distinct from ?', [col, itemId])
      .update({ [col]: itemId, updated_at: trx.fn.now() });
    if (!n && !(await trx('employee_work_info').where({ employee_id: employeeId }).first('employee_id'))) {
      await trx('employee_work_info').insert({ employee_id: employeeId, [col]: itemId });
    }
    return n > 0;
  },

  /** Form data: employees the scope reaches (active, with work info for the filters) and the rotations with their steps. */
  async options(kind: RotationKind, ctx: ScopeCtx) {
    const k = KINDS[kind];
    const [employees, rotations] = await Promise.all([
      applyEmployeeScope(db('employees as e').leftJoin('employee_work_info as w', 'w.employee_id', 'e.id').where('e.is_active', true).orderByRaw(NAME('e')), 'e.id', ctx)
        .select('e.id', db.raw(`${NAME('e')} as name`), 'e.badge_id', 'e.photo_url', 'w.shift_id', 'w.reporting_manager_id', 'w.department_id', 'w.job_position_id',
          'w.company_id', 'w.work_type_id', 'w.employee_type_id', 'w.job_role_id', db.raw("to_char(w.date_joining, 'YYYY-MM-DD') as date_joining")),
      db(`${k.rotation} as r`).orderBy('r.name').select('r.id', 'r.name', db.raw(`coalesce((
        select json_agg(json_build_object('id', t.id, 'name', t.name) order by st.position)
        from ${k.steps} st join ${k.refTable} t on t.id = st.${k.ref} where st.${k.parent} = r.id), '[]'::json) as steps`)),
    ]);
    return { employees, rotations };
  },

  /** Ids among `ids` within the scope. */
  async inScope(ids: number[], ctx: ScopeCtx): Promise<Set<number>> {
    if (!ids.length) return new Set();
    if (ctx.scope === 'all') return new Set(ids);
    return new Set((await applyEmployeeScope(db('employees as e').whereIn('e.id', [...new Set(ids)]), 'e.id', ctx).pluck('e.id')) as number[]);
  },
};
