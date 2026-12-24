import path from 'node:path';
import crypto from 'node:crypto';
import { PERMISSION_KEYS } from '../../permissions/index.js';
import { AppError } from '../../utils/AppError.js';
import { concurrency } from '../../utils/concurrency.js';
import { copyStored } from '../../utils/storage.js';
import { removeUpload, discardUpload } from '../../utils/removeUpload.js';
import { accessService } from '../access/access.service.js';
import { auditService } from '../audit/audit.log.service.js';
import { documentRequestRepository as repo } from '../../repositories/employee/employee.documentRequest.repository.js';
import {
  documentRequestSchema, documentUploadSchema, type DocumentRequestQuery,
} from '../../validators/employee/employee.documentRequest.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';
import type { DocumentRequest, DocumentRequestItem } from '../../types/employee/employee.documentRequest.types.js';
import type { DeleteUsage } from '../../types/common.types.js';

type Actor = { userId: number | null; access: ResolvedAccess; ip?: string | null };

const documentRequestPermissions = PERMISSION_KEYS.documentRequest;
const NOT_FOUND = 'Document request not found';
const ITEM_NOT_FOUND = 'Document not found';
const invalid = (errors: Record<string, string>) => AppError.unprocessable('Please correct the highlighted fields', errors);

/** Allowed file types per requested format ('any' = every uploadable type). */
const FORMAT_TYPES: Record<string, { mimes: string[]; label: string }> = {
  pdf: { mimes: ['application/pdf'], label: 'a PDF' },
  txt: { mimes: ['text/plain'], label: 'a TXT' },
  docx: { mimes: ['application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'], label: 'a Word' },
  xlsx: { mimes: ['application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'], label: 'an Excel' },
  jpg: { mimes: ['image/jpeg'], label: 'a JPG' },
  png: { mimes: ['image/png'], label: 'a PNG' },
};

const audit = (actor: Actor, what: string, id: number | null, details: Record<string, unknown> = {}) =>
  auditService.record({ actorId: actor.userId, action: `employee.document_request.${what}`, targetType: 'document_request', targetId: id, ip: actor.ip ?? null, details });

/** Ids of `employeeIds` within the permission's scope (empty when not granted). */
async function reach(access: ResolvedAccess, key: string, employeeIds: number[]) {
  const scope = accessService.scopeOf(access, key);
  return scope ? repo.inScope(employeeIds, { scope, employeeId: access.employeeId }) : new Set<number>();
}

/**
 * What the viewer may do with each document. Only the employee themselves uploads (send / replace / remove the file,
 * change its dates), while it is pending — never HR or Admin on their behalf. Approve / reject need a file and never
 * apply to the viewer's own (Super Admin excepted).
 */
async function itemsWithCan(access: ResolvedAccess, items: DocumentRequestItem[]) {
  const ids = items.map((documentRequestItem) => documentRequestItem.employee.id);
  await accessService.preloadRanks(ids);
  const [upload, approve, del] = await Promise.all([reach(access, documentRequestPermissions.upload, ids), reach(access, documentRequestPermissions.approve, ids), reach(access, documentRequestPermissions.delete, ids)]);
  const currentEmployeeId = access.all ? null : access.employeeId;
  const delScope = accessService.scopeOf(access, documentRequestPermissions.delete);
  return items.map((documentRequestItem) => {
    const pending = documentRequestItem.status === 'requested';
    const decider = approve.has(documentRequestItem.employee.id) && documentRequestItem.employee.id !== currentEmployeeId && accessService.mayActOn(access, documentRequestItem.employee.id) && !!documentRequestItem.file_url;
    const owner = access.employeeId !== null && documentRequestItem.employee.id === access.employeeId;
    const uploader = pending && owner && documentRequestItem.employee.is_active && upload.has(documentRequestItem.employee.id);
    return {
      ...documentRequestItem,
      can: {
        upload: uploader,
        remove_file: uploader && !!documentRequestItem.file_url,
        approve: decider && pending && documentRequestItem.employee.is_active,
        // Also after approval (takes it back out of the profile).
        reject: decider && documentRequestItem.status !== 'rejected',
        // A rejected document can be asked for again: the employee uploads a new file for the same request.
        request_again: approve.has(documentRequestItem.employee.id) && documentRequestItem.employee.id !== currentEmployeeId && accessService.mayActOn(access, documentRequestItem.employee.id) && documentRequestItem.status === 'rejected' && documentRequestItem.employee.is_active,
        delete: del.has(documentRequestItem.employee.id) && delScope !== 'own' && accessService.mayActOn(access, documentRequestItem.employee.id),
      },
    };
  });
}
export type DocumentItemWithCan = Awaited<ReturnType<typeof itemsWithCan>>[number];

/** Request-level actions: edit / delete must reach every employee of the request (not only those the viewer sees); delete takes their documents too, so all must be in the viewer's care. */
async function groupsWithCan(access: ResolvedAccess, groups: DocumentRequest[]) {
  const scopes = { edit: accessService.scopeOf(access, documentRequestPermissions.edit), delete: accessService.scopeOf(access, documentRequestPermissions.delete) };
  const limited = Object.values(scopes).some((scope) => scope && scope !== 'all');
  const pairs = limited || !access.all ? await repo.groupEmployees(groups.map((group) => group.id)) : [];
  await accessService.preloadRanks(pairs.map((pair) => pair.employee_id));
  const inCare = (id: number) => pairs.filter((pair) => pair.document_request_id === id).every((pair) => accessService.mayActOn(access, pair.employee_id));
  const [edit, del] = await Promise.all([reach(access, documentRequestPermissions.edit, pairs.map((pair) => pair.employee_id)), reach(access, documentRequestPermissions.delete, pairs.map((pair) => pair.employee_id))]);
  const all = (set: Set<number>, scope: string | null, id: number) =>
    !!scope && (scope === 'all' || pairs.filter((pair) => pair.document_request_id === id).every((pair) => set.has(pair.employee_id)));
  return groups.map((group) => ({ ...group, can: { edit: all(edit, scopes.edit, group.id), delete: all(del, scopes.delete, group.id) && scopes.delete !== 'own' && inCare(group.id) } }));
}

/** Deletes an uploaded temp file when the request fails. */
const discard = (file?: Express.Multer.File) => file && discardUpload(file);
const urlOf = (file: Express.Multer.File) => `/uploads/document-requests/${path.basename(file.path)}`;

/** Employee → Requests → Document Requests. */
export const documentRequestService = {
  /** Requests (accordions) with the documents the viewer can see; HR (all scope) also gets requests with no documents left. */
  async list(access: ResolvedAccess, queryBuilder: DocumentRequestQuery) {
    const ctx = accessService.require(access, documentRequestPermissions.view);
    const items = await itemsWithCan(access, await repo.listItems(queryBuilder, ctx));
    // HR also sees requests with no documents left, but only while nothing narrows the list.
    const filtered = Object.entries(queryBuilder).some(([key, value]) => key !== 'format' && value !== undefined);
    const groups = await repo.listGroups(ctx.scope === 'all' && !filtered ? 'all' : [...new Set(items.map((item) => item.document_request_id))], queryBuilder.format);
    return (await groupsWithCan(access, groups)).map((group) => ({ ...group, items: items.filter((item) => item.document_request_id === group.id) }));
  },

  /** Fetches one document request with its items in the viewer's scope, 404 if none are visible. */
  async get(access: ResolvedAccess, id: number) {
    const ctx = accessService.require(access, documentRequestPermissions.view);
    const group = await repo.group(id);
    const items = group ? await itemsWithCan(access, await repo.listItems({}, ctx, id)) : [];
    if (!group || (ctx.scope !== 'all' && !items.length)) throw AppError.notFound(NOT_FOUND);
    return { ...(await groupsWithCan(access, [group]))[0]!, items };
  },

  /** One document (the row modal). */
  async item(access: ResolvedAccess, id: number): Promise<DocumentItemWithCan & { request: DocumentRequest }> {
    const row = await repo.item(id, accessService.require(access, documentRequestPermissions.view));
    if (!row) throw AppError.notFound(ITEM_NOT_FOUND);
    const request = (await repo.group(row.document_request_id))!;
    return { ...(await itemsWithCan(access, [row]))[0]!, request };
  },

  /** Form data for the Document Request dialog: employees in the create/edit scope whom the viewer looks after (never the viewer). */
  async options(access: ResolvedAccess) {
    const options = await repo.options(accessService.require(access, accessService.can(access, documentRequestPermissions.create) ? documentRequestPermissions.create : documentRequestPermissions.edit));
    const actable = await accessService.actableIds(access, options.employees.map((employee: { id: number }) => employee.id));
    return { ...options, employees: options.employees.filter((employee: { id: number }) => actable.has(employee.id)) };
  },

  /** Creates a document request for the chosen (active) employees, one item per employee. */
  async create(actor: Actor, body: unknown) {
    const input = documentRequestSchema.parse(body);
    const employeeIds = [...new Set(input.employee_ids)];
    await accessService.requireReach(actor.access, documentRequestPermissions.create, employeeIds);
    await accessService.assertMayActOn(actor.access, employeeIds, 'ask for a document from');
    const active = await repo.activeEmployees(employeeIds);
    if (active.size !== employeeIds.length) throw invalid({ employee_ids: 'Some selected employees are no longer active' });
    const id = await repo.createGroup({
      title: input.title, format: input.format, max_size_mb: input.max_size_mb, description: input.description, created_by: actor.userId, updated_by: actor.userId,
    }, employeeIds);
    await audit(actor, 'created', id, { title: input.title, employees: employeeIds.length });
    return this.get(actor.access, id);
  },

  /** Edits a request; employees can be added, and removed while their document is still pending. */
  async update(actor: Actor, id: number, body: unknown) {
    const before = await this.get(actor.access, id);
    if (!before.can.edit) throw AppError.forbidden("You can't edit this document request");
    const input = documentRequestSchema.parse(body);
    concurrency.check('document request', before, input.version);
    const wanted = new Set(input.employee_ids);
    const current = await repo.groupItems(id);
    const removed = current.filter((itemRaw) => !wanted.has(itemRaw.employee_id));
    if (removed.some((itemRaw) => itemRaw.status !== 'requested')) {
      throw invalid({ employee_ids: 'An employee whose document is already approved or rejected cannot be removed' });
    }
    const added = [...wanted].filter((employeeId) => !current.some((itemRaw) => itemRaw.employee_id === employeeId));
    await accessService.requireReach(actor.access, documentRequestPermissions.edit, [...added, ...removed.map((itemRaw) => itemRaw.employee_id)]);
    await accessService.assertMayActOn(actor.access, added, 'ask for a document from');
    await accessService.assertMayActOn(actor.access, removed.map((itemRaw) => itemRaw.employee_id), 'take a document request away from');
    if (added.length && (await repo.activeEmployees(added)).size !== added.length) throw invalid({ employee_ids: 'Some selected employees are no longer active' });
    const files = await repo.updateGroup(id, input.version ?? before.version, {
      title: input.title, format: input.format, max_size_mb: input.max_size_mb, description: input.description, updated_by: actor.userId,
    }, added, removed.map((itemRaw) => itemRaw.id));
    if (files === false) concurrency.check('document request', await repo.group(id) ?? before, -1);
    (files || []).forEach(removeUpload);
    await audit(actor, 'updated', id, { title: input.title, added: added.length, removed: removed.length });
    return this.get(actor.access, id);
  },

  /** What deleting these document requests would take with them, for the delete-confirmation dialog: every employee's document in them, named. */
  async groupsUsage(access: ResolvedAccess, ids: number[]): Promise<DeleteUsage> {
    const groups = [];
    for (const id of ids) {
      const group = await this.get(access, id);
      if (!group.can.delete) throw AppError.forbidden("You can't delete this document request");
      groups.push(group);
    }
    const statusLabel = { requested: 'Requested', approved: 'Approved', rejected: 'Rejected' };
    const employees = groups.flatMap((group) => group.items.map((item) => ({ label: item.employee.name, sublabel: statusLabel[item.status] })));
    return {
      record_label: groups.length === 1 ? groups[0]!.title : `${groups.length} document requests`,
      blocked: [],
      related: [{ key: 'employees', label: 'Employees', count: employees.length, items: employees }],
    };
  },

  /** Deletes whole document requests, cleaning up any uploaded files. */
  async removeGroups(actor: Actor, ids: number[]) {
    for (const id of ids) {
      if (!(await this.get(actor.access, id)).can.delete) throw AppError.forbidden("You can't delete this document request");
    }
    (await repo.removeGroups(ids)).forEach(removeUpload);
    await audit(actor, 'deleted', null, { ids });
    return { deleted: ids.length };
  },

  /** Uploads (or replaces) the file of a pending document and/or changes its issue / expiry dates. */
  async upload(actor: Actor, id: number, body: unknown, file?: Express.Multer.File) {
    try {
      const item = await this.item(actor.access, id);
      if (!item.can.upload) {
        throw AppError.forbidden(item.status !== 'requested' ? `This document is already ${item.status}`
          : item.employee.id !== actor.access.employeeId ? 'Only the employee can upload or change their own document' : "You can't upload this document");
      }
      const input = documentUploadSchema.parse(body ?? {});
      concurrency.check('document', item, input.version);
      if (!file && !item.file_url) throw invalid({ file: 'Choose a file to upload' });
      const errors: Record<string, string> = {};
      const allowed = FORMAT_TYPES[item.request.format];
      if (file && allowed && !allowed.mimes.includes(file.mimetype)) errors.file = `This request needs ${allowed.label} file`;
      if (file && item.request.max_size_mb && file.size > item.request.max_size_mb * 1024 * 1024) errors.file = `File must be ${item.request.max_size_mb} MB or smaller`;
      if (Object.keys(errors).length) throw invalid(errors);
      const row: Record<string, unknown> = { issue_date: input.issue_date, expiry_date: input.expiry_date, updated_by: actor.userId };
      if (file) {
        Object.assign(row, {
          file_url: urlOf(file), file_name: file.originalname.slice(0, 255), mime_type: file.mimetype, size_bytes: file.size,
          uploaded_by: actor.userId, uploaded_at: new Date(),
        });
      }
      if (!(await repo.updateItem(id, input.version ?? item.version, row))) concurrency.check('document', await this.item(actor.access, id), -1);
      if (file && item.file_url) removeUpload(item.file_url);
      await audit(actor, file ? 'uploaded' : 'document_updated', item.document_request_id, { item_id: id, employee_id: item.employee.id });
      return this.item(actor.access, id);
    } catch (err) {
      discard(file);
      throw err;
    }
  },

  /** Removes the file of a pending document (back to "No document"). */
  async removeFile(actor: Actor, id: number, version?: number) {
    const item = await this.item(actor.access, id);
    if (!item.can.remove_file) {
      throw AppError.forbidden(!item.file_url ? 'There is no file to remove'
        : item.employee.id !== actor.access.employeeId ? 'Only the employee can remove their own document' : "You can't remove this file");
    }
    concurrency.check('document', item, version);
    const row = { file_url: null, file_name: null, mime_type: null, size_bytes: null, uploaded_by: null, uploaded_at: null, issue_date: null, expiry_date: null, updated_by: actor.userId };
    if (!(await repo.updateItem(id, version ?? item.version, row))) concurrency.check('document', await this.item(actor.access, id), -1);
    removeUpload(item.file_url);
    await audit(actor, 'file_removed', item.document_request_id, { item_id: id, employee_id: item.employee.id });
    return this.item(actor.access, id);
  },

  /** Approves a document; a copy is added to the employee's profile (Documents tab). */
  async approve(actor: Actor, id: number, version?: number) {
    const item = await this.item(actor.access, id);
    if (!item.can.approve) throw AppError.forbidden(!item.file_url ? 'No document has been uploaded yet' : "You can't approve this document");
    concurrency.check('document', item, version);
    const copy = `${crypto.randomUUID()}${path.extname(item.file_url!)}`;
    if (!(await copyStored(item.file_url!, `/uploads/employee-documents/${copy}`))) throw AppError.notFound('The uploaded file could not be found');
    const raw = (await repo.itemRaw(id))!;
    try {
      const saved = await repo.transaction(async (trx) => {
        if (!(await repo.updateItem(id, version ?? item.version, {
          status: 'approved', reject_reason: null, decided_by: actor.userId, decided_at: trx.fn.now(), updated_by: actor.userId,
        }, trx))) return false;
        await repo.addProfileDocument({
          employee_id: item.employee.id, title: item.request.title, file_url: `/uploads/employee-documents/${copy}`, file_name: item.file_name,
          mime_type: item.mime_type, size_bytes: item.size_bytes, uploaded_by: raw.uploaded_by, uploaded_by_name: item.uploaded_by_name,
          document_request_item_id: id,
        }, trx);
        return true;
      });
      if (!saved) concurrency.check('document', await this.item(actor.access, id), -1);
    } catch (err) {
      removeUpload(`/uploads/employee-documents/${copy}`);
      throw err;
    }
    await audit(actor, 'approved', item.document_request_id, { item_id: id, employee_id: item.employee.id });
    return this.item(actor.access, id);
  },

  /** Rejects a document with a reason; after approval its profile copy is removed. */
  async reject(actor: Actor, id: number, reason: string, version?: number) {
    const item = await this.item(actor.access, id);
    if (!item.can.reject) throw AppError.forbidden(!item.file_url ? 'No document has been uploaded yet' : "You can't reject this document");
    concurrency.check('document', item, version);
    const result = await repo.transaction(async (trx) => {
      if (!(await repo.updateItem(id, version ?? item.version, {
        status: 'rejected', reject_reason: reason, decided_by: actor.userId, decided_at: trx.fn.now(), updated_by: actor.userId,
      }, trx))) return false;
      return { profileFile: await repo.removeProfileDocument(id, trx) };
    });
    if (!result) concurrency.check('document', await this.item(actor.access, id), -1);
    else removeUpload(result.profileFile);
    await audit(actor, 'rejected', item.document_request_id, { item_id: id, employee_id: item.employee.id, was: item.status });
    return this.item(actor.access, id);
  },

  /**
   * Asks again for a rejected document: back to pending with no file (the rejected one is deleted), so the employee
   * can upload a new one. The reject reason stays, so they know what to fix.
   */
  async requestAgain(actor: Actor, id: number, version?: number) {
    const item = await this.item(actor.access, id);
    if (!item.can.request_again) throw AppError.forbidden(item.status !== 'rejected' ? 'Only a rejected document can be requested again' : "You can't request this document again");
    concurrency.check('document', item, version);
    const row = {
      status: 'requested', file_url: null, file_name: null, mime_type: null, size_bytes: null, issue_date: null, expiry_date: null,
      uploaded_by: null, uploaded_at: null, decided_by: null, decided_at: null, updated_by: actor.userId,
    };
    if (!(await repo.updateItem(id, version ?? item.version, row))) concurrency.check('document', await this.item(actor.access, id), -1);
    removeUpload(item.file_url);
    await audit(actor, 'requested_again', item.document_request_id, { item_id: id, employee_id: item.employee.id });
    return this.item(actor.access, id);
  },

  /** Bulk approve / reject: each allowed document is done, the others are skipped. */
  async bulk(actor: Actor, action: 'approve' | 'reject', ids: number[], reason = '') {
    let done = 0;
    for (const id of ids) {
      try {
        if (action === 'approve') await this.approve(actor, id);
        else await this.reject(actor, id, reason);
        done += 1;
      } catch (err) {
        if (!(err instanceof AppError)) throw err;
      }
    }
    return { done, skipped: ids.length - done };
  },

  /** Removes employees' documents from requests (an approved document's profile copy stays). */
  async removeItems(actor: Actor, ids: number[]) {
    for (const id of ids) {
      if (!(await this.item(actor.access, id)).can.delete) throw AppError.forbidden("You can't delete this document");
    }
    (await repo.removeItems(ids)).forEach(removeUpload);
    await audit(actor, 'documents_deleted', null, { item_ids: ids });
    return { deleted: ids.length };
  },
};
