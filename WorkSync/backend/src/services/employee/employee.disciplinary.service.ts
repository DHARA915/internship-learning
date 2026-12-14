import path from 'node:path';
import crypto from 'node:crypto';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { copyStored } from '../../utils/storage.js';
import { removeUpload, discardUpload } from '../../utils/removeUpload.js';
import { accessService } from '../access/access.service.js';
import { auditService } from '../audit/audit.log.service.js';
import { disciplinaryRepository as repo } from '../../repositories/employee/employee.disciplinary.repository.js';
import { disciplinarySchema, type DisciplinaryInput, type DisciplinaryQuery } from '../../validators/employee/employee.disciplinary.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { DeleteUsage } from '../../types/common.types.js';

type Actor = { userId: number; access: ResolvedAccess; ip?: string | null };
/** Multipart form: `data` (JSON) and an optional `attachment` file. */
type FormBody = { data?: unknown; file?: Express.Multer.File };

const disciplinaryActionPermissions = PERMISSION_KEYS.disciplinaryAction;
const NOT_FOUND = 'Disciplinary action not found';
const invalid = (errors: Record<string, string>) => AppError.unprocessable('Please correct the highlighted fields', errors);

const audit = (actor: Actor, what: string, id: number | null, details: Record<string, unknown>) =>
  auditService.record({ actorId: actor.userId, action: `employee.disciplinary_action.${what}`, targetType: 'disciplinary_action', targetId: id, ip: actor.ip ?? null, details });

const fileUrl = (file: Express.Multer.File) => `/uploads/disciplinary-actions/${path.basename(file.path)}`;
const dropFile = (file?: Express.Multer.File) => file && discardUpload(file);

/** Copies an action's attachment for a duplicate (a new file, so deleting one never breaks the other). */
async function copyFile(url: string): Promise<string | null> {
  if (!url.startsWith('/uploads/disciplinary-actions/')) return null;
  const newUrl = `/uploads/disciplinary-actions/${crypto.randomUUID()}${path.extname(url)}`;
  return (await copyStored(url, newUrl)) ? newUrl : null;
}

/** Validates the form against the chosen action type: Unit in / Days / Hours only for a suspension. */
async function parse(actor: Actor, data: unknown) {
  let body = data;
  if (typeof data === 'string') {
    try { body = JSON.parse(data); } catch { throw AppError.badRequest('Invalid form data'); }
  }
  const input = disciplinarySchema.parse(body);
  const type = await repo.actionType(input.action_type_id);
  if (!type) throw invalid({ action_type_id: 'This action no longer exists' });
  if (type.block_login && !accessService.can(actor.access, disciplinaryActionPermissions.loginBlock)) {
    throw invalid({ action_type_id: "You can't take an action that blocks login" });
  }
  // Separation of duties: nobody (but Super Admin) takes an action against themselves.
  if (!actor.access.all && actor.access.employeeId !== null && input.employee_ids.includes(actor.access.employeeId)) {
    throw invalid({ employee_ids: "You can't take a disciplinary action against yourself" });
  }
  const missing = await repo.missingEmployees(input.employee_ids);
  if (missing.length) throw invalid({ employee_ids: 'Some chosen employees are no longer active' });

  let length: Pick<DisciplinaryInput, 'unit_in' | 'days' | 'hours'> = { unit_in: null, days: null, hours: null };
  if (type.action_type === 'suspension') {
    const unit = input.unit_in ?? 'days';
    if (unit === 'days' && !input.days) throw invalid({ days: 'Days is required' });
    if (unit === 'hours' && !input.hours) throw invalid({ hours: 'Hours is required' });
    length = unit === 'days' ? { unit_in: 'days', days: input.days, hours: null } : { unit_in: 'hours', days: null, hours: input.hours };
  }
  return { input, type, row: { action_type_id: input.action_type_id, description: input.description, start_date: input.start_date, ...length } };
}

/** Employee → Policies & Discipline → Disciplinary Actions. Every check runs against the employees on the action. */
export const disciplinaryService = {
  /** Lists disciplinary actions within the viewer's scope. */
  list(access: ResolvedAccess, queryBuilder: DisciplinaryQuery) {
    return repo.list(queryBuilder, accessService.require(access, disciplinaryActionPermissions.view));
  },

  /** Action types for the list filter. */
  async actionTypes(access: ResolvedAccess) {
    accessService.require(access, disciplinaryActionPermissions.view);
    return repo.actionTypes();
  },

  /** One action; 404 when none of its employees is within the view scope. */
  async get(access: ResolvedAccess, id: number) {
    const ctx = accessService.require(access, disciplinaryActionPermissions.view);
    const action = await repo.findById(id, ctx);
    if (!action || !action.employees.length) throw AppError.notFound(NOT_FOUND);
    return action;
  },

  /** Form data: action types (login-blocking ones only with that permission) and the employees the create / edit scope reaches. */
  async options(access: ResolvedAccess) {
    const disciplinaryOptions = await repo.options(accessService.require(access, accessService.can(access, disciplinaryActionPermissions.create) ? disciplinaryActionPermissions.create : disciplinaryActionPermissions.edit));
    const self = access.all ? null : access.employeeId;
    return { employees: disciplinaryOptions.employees.filter((employee) => employee.id !== self), action_types: accessService.can(access, disciplinaryActionPermissions.loginBlock) ? disciplinaryOptions.action_types : disciplinaryOptions.action_types.filter((action_type) => !action_type.block_login) };
  },

  /** Create (and Duplicate, which may copy the source action's attachment). */
  async create(actor: Actor, { data, file }: FormBody) {
    try {
      const { input, row } = await parse(actor, data);
      await accessService.requireReach(actor.access, disciplinaryActionPermissions.create, input.employee_ids);
      let attachment: Record<string, string | null> = file ? { attachment_url: fileUrl(file), attachment_name: file.originalname.slice(0, 255) } : {};
      if (!file && input.copy_attachment_from) {
        const source = await this.get(actor.access, input.copy_attachment_from);
        const url = source.attachment_url && (await copyFile(source.attachment_url));
        if (url) attachment = { attachment_url: url, attachment_name: source.attachment_name };
      }
      const id = await repo.transaction((trx) => repo.create({ ...row, ...attachment, created_by: actor.userId, updated_by: actor.userId }, input.employee_ids, trx));
      await audit(actor, 'created', id, { employees: input.employee_ids, action_type_id: row.action_type_id, duplicate_of: input.copy_attachment_from ?? undefined });
      return this.get(actor.access, id);
    } catch (err) {
      dropFile(file);
      throw err;
    }
  },

  /** Edit: the action's current employees and the new ones must all be within the edit scope. */
  async update(actor: Actor, id: number, { data, file }: FormBody) {
    try {
      const before = await this.get(actor.access, id);
      const { input, row } = await parse(actor, data);
      const current = await repo.employeeIds(id);
      await accessService.requireReach(actor.access, disciplinaryActionPermissions.edit, [...current, ...input.employee_ids]);
      const removeAttachment = !!input.remove_attachment;
      const attachment = file ? { attachment_url: fileUrl(file), attachment_name: file.originalname.slice(0, 255) }
        : removeAttachment ? { attachment_url: null, attachment_name: null } : {};
      await repo.transaction((trx) => repo.update(id, { ...row, ...attachment, updated_by: actor.userId }, input.employee_ids, trx));
      if (file || removeAttachment) removeUpload(before.attachment_url);
      await audit(actor, 'updated', id, { employees: input.employee_ids, action_type_id: row.action_type_id });
      return this.get(actor.access, id);
    } catch (err) {
      dropFile(file);
      throw err;
    }
  },

  /** Takes one employee off an action (the avatar list ×); the last one can't be removed — delete the action instead. */
  async removeEmployee(actor: Actor, id: number, employeeId: number) {
    await this.get(actor.access, id);
    const current = await repo.employeeIds(id);
    if (!current.includes(employeeId)) throw AppError.notFound('Employee is not on this action');
    if (current.length === 1) throw AppError.unprocessable('An action needs at least one employee. Delete the action instead.');
    await accessService.requireReach(actor.access, disciplinaryActionPermissions.edit, current);
    await repo.removeEmployee(id, employeeId);
    await audit(actor, 'employee_removed', id, { employee_id: employeeId });
    return this.get(actor.access, id);
  },

  /** What deleting these actions would take with them: the employees they are recorded against. */
  async usage(access: ResolvedAccess, ids: number[]): Promise<DeleteUsage> {
    const ctx = accessService.require(access, disciplinaryActionPermissions.delete);
    const actions = await Promise.all(ids.map((id) => repo.findById(id, ctx)));
    const found = actions.filter((action) => action && action.employees.length);
    if (found.length !== ids.length) throw AppError.notFound(NOT_FOUND);
    const record_label = found.length > 1 ? `${found.length} disciplinary actions` : found[0]!.action_name;
    const employees = new Map(found.flatMap((action) => action!.employees.map((employee) => [employee.id, employee] as const)));
    return {
      record_label,
      blocked: [],
      related: [{ key: 'employees', label: 'Employees', count: employees.size, items: [...employees.values()].map((employee) => ({ label: employee.name, sublabel: employee.badge_id ?? undefined })) }],
    };
  },

  /** Deletes actions whose employees are all within the delete scope. */
  async remove(actor: Actor, ids: number[]) {
    const ctx = accessService.require(actor.access, disciplinaryActionPermissions.delete);
    for (const id of ids) {
      const found = await repo.findById(id, ctx);
      if (!found || !found.employees.length) throw AppError.notFound(NOT_FOUND);
      await accessService.requireReach(actor.access, disciplinaryActionPermissions.delete, await repo.employeeIds(id));
    }
    const files = await repo.remove(ids);
    files.forEach(removeUpload);
    await audit(actor, 'deleted', null, { ids });
    return { deleted: ids.length };
  },

  /** /uploads/disciplinary-actions/… files: only to users who can see that action. */
  async requireFileAccess(access: ResolvedAccess, url: string) {
    const id = await repo.attachmentAction(url);
    if (id === undefined) throw AppError.notFound();
    await this.get(access, id);
  },
};
