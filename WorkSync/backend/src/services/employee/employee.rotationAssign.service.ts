import type { Knex } from 'knex';
import { db } from '../../config/database.js';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { formatDay, today } from '../../utils/date.js';
import { describeRule, nextSwitchAfter, stepIndexOn, type RotationRule } from '../../utils/rotation.js';
import { accessService } from '../access/access.service.js';
import { auditService } from '../audit/audit.log.service.js';
import { KINDS, rotationAssignRepository as repo } from '../../repositories/employee/employee.rotationAssign.repository.js';
import {
  rotationAssignCreateSchema, rotationAssignUpdateSchema, type RotationAssignQuery,
} from '../../validators/employee/employee.rotationAssign.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { RotationAssign, RotationAssignRow, RotationKind } from '../../types/employee/employee.rotationAssign.types.js';

type Actor = { userId: number | null; access: ResolvedAccess; ip?: string | null };

const KEYS = { shift: PERMISSION_KEYS.rotatingShift, work_type: PERMISSION_KEYS.rotatingWorkType } as const;
const FEATURE = { shift: 'rotating_shift', work_type: 'rotating_work_type' } as const;
const SELF_MESSAGE = "You can't assign your own rotation. Your reporting manager or HR does that.";
const invalid = (errors: Record<string, string>) => AppError.unprocessable('Please correct the highlighted fields', errors);
/** The day a rotation is checked from: its start date, or today when that has passed. */
const laterOf = (start?: string) => (start && start > today() ? start : today());
const ruleOf = (rotationAssignRow: Pick<RotationAssignRow, 'start_date' | 'based_on' | 'rotate_after_days' | 'rotate_every'>): RotationRule => rotationAssignRow;

const audit = (kind: RotationKind, actor: Actor, what: string, id: number | null, details: Record<string, unknown> = {}) =>
  auditService.record({ actorId: actor.userId, action: `employee.${FEATURE[kind]}.${what}`, targetType: FEATURE[kind], targetId: id, ip: actor.ip ?? null, details });

/** Message for an employee who can't take a new rotation / change because of an active one. Shared with the request services. */
export function rotationBlockMessage(kind: RotationKind, name: string, rotationAssignRow: Pick<RotationAssignRow, 'rotation' | 'based_on' | 'rotate_after_days' | 'rotate_every'>, who = 'is') {
  const title = KINDS[kind].title;
  return `${name} ${who} on the ${KINDS[kind].noun} rotation "${rotationAssignRow.rotation.name}" (${describeRule(rotationAssignRow).toLowerCase()}). `
    + `Archive or delete their ${title} Assign first (Employee → Work Schedules), then try again.`;
}

/** A rotation only fights a request whose days reach its start date (a permanent request has no end). */
export const rotationOverlaps = (rotationAssignRow: Pick<RotationAssignRow, 'start_date'>, till: string | null | undefined) => !till || till >= rotationAssignRow.start_date;

/** The step the rotation is on today, the next switch and the step after it. Before the start date nothing is current yet. */
function derive(row: RotationAssignRow, date: string) {
  const steps = row.rotation.steps;
  if (!row.is_active || !steps.length) return { current_item: null, next_switch: null, next_item: null };
  const rule = ruleOf(row);
  if (date < row.start_date) return { current_item: null, next_switch: row.start_date, next_item: steps[0]! };
  const index = stepIndexOn(rule, date, steps.length);
  return { current_item: steps[index]!, next_switch: nextSwitchAfter(rule, date), next_item: steps[(index + 1) % steps.length]! };
}

/** Rotating Shift Assign / Rotating Work Type Assign: one service, `kind` picks the tables and permissions. */
export const rotationAssignService = {
  /** What the viewer may do with each row (below "all" scope it depends on the employee). */
  async withCan(kind: RotationKind, access: ResolvedAccess, rows: RotationAssignRow[]): Promise<RotationAssign[]> {
    const permissionKeys = KEYS[kind];
    const ids = rows.map((row) => row.employee.id);
    const reach = async (key: string) => {
      const scope = accessService.scopeOf(access, key);
      return scope ? repo.inScope(ids, { scope, employeeId: access.employeeId }) : new Set<number>();
    };
    const [edit, del] = await Promise.all([reach(permissionKeys.edit), reach(permissionKeys.delete)]);
    const date = today();
    // Nobody (but Super Admin) changes their own rotation, and HR only that of people below them (access.service.ts): it is set by someone above.
    await accessService.preloadRanks(ids);
    const mine = (id: number) => !accessService.mayActOn(access, id);
    return rows.map((row) => ({
      ...row,
      rotate: describeRule(row),
      ...derive(row, date),
      can: {
        edit: row.is_active && edit.has(row.employee.id) && !mine(row.employee.id),
        archive: edit.has(row.employee.id) && !mine(row.employee.id),
        delete: del.has(row.employee.id) && !mine(row.employee.id),
      },
    }));
  },

  /** Lists rotation assignments within the viewer's scope, filtered also by derived current/next step fields. */
  async list(kind: RotationKind, access: ResolvedAccess, queryBuilder: RotationAssignQuery) {
    const rows = await this.withCan(kind, access, await repo.list(kind, queryBuilder, accessService.require(access, KEYS[kind].view)));
    // Current / next shift and the next switch are worked out, so these filters run here.
    const has = (list: number[] | undefined, id: number | undefined) => !list?.length || (id !== undefined && list.includes(id));
    return rows.filter((row) => has(queryBuilder.current_item_id, row.current_item?.id) && has(queryBuilder.next_item_id, row.next_item?.id) && (!queryBuilder.next_switch_from || (!!row.next_switch && row.next_switch >= queryBuilder.next_switch_from)) && (!queryBuilder.next_switch_to || (!!row.next_switch && row.next_switch <= queryBuilder.next_switch_to)));
  },

  /** Fetches one rotation assignment by id, 404 if outside the viewer's scope. */
  async get(kind: RotationKind, access: ResolvedAccess, id: number) {
    const row = await repo.findById(kind, id, accessService.require(access, KEYS[kind].view));
    if (!row) throw AppError.notFound(`${KINDS[kind].title} Assign not found`);
    return (await this.withCan(kind, access, [row]))[0]!;
  },

  async options(kind: RotationKind, access: ResolvedAccess) {
    const permissionKeys = KEYS[kind];
    // The form's employees follow the create (else edit, else view) scope; the rotations are the same for everyone.
    const key = [permissionKeys.create, permissionKeys.edit].find((item) => accessService.can(access, item)) ?? permissionKeys.view;
    const options = await repo.options(kind, accessService.require(access, key));
    // You can't assign yourself a rotation (Super Admin aside), so you aren't offered in the list.
    if (access.all) return options;
    const actable = await accessService.actableIds(access, options.employees.map((employee) => employee.id));
    return { ...options, employees: options.employees.filter((employee) => employee.id !== access.employeeId && actable.has(employee.id)) };
  },

  /**
   * Checks one employee for a new / edited / unarchived assignment. Returns the reason it can't be done (shown under the
   * Employees field), or null. `exceptId` is the assignment being edited.
   */
  async problem(kind: RotationKind, employeeId: number, exceptId?: number, startDate?: string): Promise<string | null> {
    const emp = await repo.employee(employeeId);
    if (!emp) return 'This employee no longer exists';
    if (!emp.is_active) return `${emp.name} is no longer active`;
    const other = await repo.activeFor(kind, employeeId, exceptId);
    if (other) {
      return `${emp.name} already has an active ${KINDS[kind].title} Assign on "${other.rotation.name}" (${describeRule(other).toLowerCase()}). `
        + 'Archive or delete that assignment first.';
    }
    // An approved request is committed (it changes the shift), so it blocks; a pending one doesn't: assigning closes it.
    // Only a request still running when the rotation starts clashes with it (one that ends before the start date doesn't).
    const open = await repo.openRequest(kind, employeeId, laterOf(startDate));
    if (open) {
      return `${emp.name} has an approved ${KINDS[kind].requestTitle} from ${formatDay(open.requested_date)} that would clash with a rotation. `
        + 'Reject it (Employee → Requests), then assign the rotation.';
    }
    return null;
  },

  async create(kind: RotationKind, actor: Actor, body: unknown) {
    const permissionKeys = KEYS[kind];
    const input = rotationAssignCreateSchema.parse(body);
    await accessService.requireReach(actor.access, permissionKeys.create, input.employee_ids);
    await accessService.assertMayActOn(actor.access, input.employee_ids.filter((employeeId) => employeeId !== actor.access.employeeId), 'assign a rotation to');
    const errors: Record<string, string> = {};
    const rotation = await repo.rotation(kind, input.rotation_id);
    if (!rotation) errors.rotation_id = `This ${KINDS[kind].title.toLowerCase()} no longer exists`;
    else if (!rotation.steps) errors.rotation_id = `This ${KINDS[kind].title.toLowerCase()} has no ${KINDS[kind].noun}s yet. Add them in Configuration first`;
    if (!actor.access.all && input.start_date < today()) errors.start_date = "The start date can't be in the past";
    const problems: string[] = [];
    if (!actor.access.all && actor.access.employeeId && input.employee_ids.includes(actor.access.employeeId)) {
      problems.push(SELF_MESSAGE);
    }
    for (const id of input.employee_ids.filter((employee_id) => employee_id !== actor.access.employeeId || actor.access.all)) {
      const part = await this.problem(kind, id, undefined, input.start_date);
      if (part) problems.push(part);
    }
    if (problems.length) errors.employee_ids = problems.join(' ');
    if (Object.keys(errors).length) throw invalid(errors);
    let closed = 0;
    const ids = await repo.transaction(async (trx) => {
      const created: number[] = [];
      for (const employeeId of input.employee_ids) {
        const id = await repo.create(kind, {
          employee_id: employeeId, rotation_id: input.rotation_id, start_date: input.start_date, based_on: input.based_on,
          rotate_after_days: input.rotate_after_days, rotate_every: input.rotate_every, created_by: actor.userId, updated_by: actor.userId,
        }, trx);
        created.push(id);
        await this.applyRow(kind, id, trx);
        closed += await this.closePending(kind, employeeId, rotation!.name, actor, trx, input.start_date);
      }
      return created;
    });
    await audit(kind, actor, 'created', ids.length === 1 ? ids[0]! : null, { employee_ids: input.employee_ids, rotation_id: input.rotation_id });
    return { created: ids.length, ids, closed_requests: closed };
  },

  /** Applies today's step of a stored assignment to its employee's work info (inside the caller's transaction). True when it changed. */
  /** Closes the employee's pending requests (a rotation replaces them) with a note on each. Returns how many. */
  async closePending(kind: RotationKind, employeeId: number, rotationName: string, actor: Actor, trx: Knex | Knex.Transaction, startDate?: string) {
    const ids = await repo.pendingRequestIds(kind, employeeId, laterOf(startDate), trx);
    await repo.closeRequests(kind, ids, actor.userId, `Closed automatically: the employee was put on the ${KINDS[kind].noun} rotation "${rotationName}".`, trx);
    return ids.length;
  },

  /** Applies today's step of a stored assignment to its employee's work info. True when it changed. */
  async applyRow(kind: RotationKind, id: number, trx: Knex | Knex.Transaction) {
    const row = await repo.forApply(kind, id, trx);
    const date = today();
    if (!row || !row.is_active || !row.employee_active || date < row.start_date || !row.steps.length) return false;
    return repo.setWork(kind, row.employee_id, row.steps[stepIndexOn(ruleOf(row), date, row.steps.length)]!, trx);
  },

  /** Edits a rotation assignment (rotation, dates, cadence) and re-applies today's step. */
  async update(kind: RotationKind, actor: Actor, id: number, body: unknown) {
    const permissionKeys = KEYS[kind];
    const before = await this.get(kind, actor.access, id);
    if (!before.can.edit) throw AppError.forbidden(before.is_active ? "You can't edit this assignment" : 'Unarchive this assignment before editing it');
    const input = rotationAssignUpdateSchema.parse(body);
    await accessService.requireReach(actor.access, permissionKeys.edit, [before.employee.id]);
    const errors: Record<string, string> = {};
    const rotation = await repo.rotation(kind, input.rotation_id);
    if (!rotation) errors.rotation_id = `This ${KINDS[kind].title.toLowerCase()} no longer exists`;
    else if (!rotation.steps) errors.rotation_id = `This ${KINDS[kind].title.toLowerCase()} has no ${KINDS[kind].noun}s yet. Add them in Configuration first`;
    const startChanged = input.start_date !== before.start_date;
    if (startChanged && !actor.access.all && input.start_date < today()) errors.start_date = "The start date can't be in the past";
    if (Object.keys(errors).length) throw invalid(errors);
    await repo.transaction(async (trx) => {
      await repo.update(kind, id, {
        rotation_id: input.rotation_id, start_date: input.start_date, based_on: input.based_on,
        rotate_after_days: input.rotate_after_days, rotate_every: input.rotate_every, updated_by: actor.userId,
      }, trx);
      await this.applyRow(kind, id, trx);
    });
    await audit(kind, actor, 'updated', id, { employee_id: before.employee.id, rotation_id: input.rotation_id });
    return this.get(kind, actor.access, id);
  },

  /** Archive (is_active = false) or unarchive. Each allowed row is done; others are skipped with a reason in `errors`. */
  async setActive(kind: RotationKind, actor: Actor, ids: number[], active: boolean) {
    const errors: string[] = [];
    let done = 0;
    for (const id of ids) {
      const row = await repo.findById(kind, id, accessService.require(actor.access, KEYS[kind].view));
      if (!row) { errors.push('An assignment no longer exists'); continue; }
      const [full] = await this.withCan(kind, actor.access, [row]);
      if (!full!.can.archive) { errors.push(`${row.employee.name}: you can't ${active ? 'unarchive' : 'archive'} this assignment`); continue; }
      if (row.is_active === active) continue;
      if (active) {
        const part = await this.problem(kind, row.employee.id, id, row.start_date);
        if (part) { errors.push(part); continue; }
      }
      await repo.transaction(async (trx) => {
        await repo.update(kind, id, { is_active: active, archived_on: active ? null : today(), updated_by: actor.userId }, trx);
        if (active) {
          await this.applyRow(kind, id, trx);
          await this.closePending(kind, row.employee.id, row.rotation.name, actor, trx, row.start_date);
        }
      });
      await audit(kind, actor, active ? 'unarchived' : 'archived', id, { employee_id: row.employee.id });
      done += 1;
    }
    // Nothing could be done: say exactly why (shown as the page message).
    if (!done && errors.length) throw AppError.conflict(errors.join(' '));
    return { done, skipped: ids.length - done, errors };
  },

  /** Deletes rotation assignments the viewer may delete. */
  async remove(kind: RotationKind, actor: Actor, ids: number[]) {
    for (const id of ids) {
      const row = await this.get(kind, actor.access, id);
      if (!row.can.delete) throw AppError.forbidden(`You can't delete the assignment of ${row.employee.name}`);
    }
    await repo.remove(kind, ids);
    await audit(kind, actor, 'deleted', ids.length === 1 ? ids[0]! : null, { ids });
    return { deleted: ids.length };
  },

  /** The job: every started, active assignment moves its employee to today's step. */
  async runDue(kind: RotationKind, date = today()) {
    let changed = 0;
    for (const row of await repo.started(kind, date)) {
      if (await this.applyRow(kind, row.id, db)) {
        changed += 1;
        await auditService.record({ actorId: null, action: `employee.${FEATURE[kind]}.switched`, targetType: FEATURE[kind], targetId: row.id, ip: null,
          details: { employee_id: row.employee.id } });
      }
    }
    return { changed };
  },
};
