import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { AppError } from '../../utils/AppError.js';
import { sentVersion } from '../../utils/concurrency.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { documentRequestService as service } from '../../services/employee/employee.documentRequest.service.js';
import type { DocumentRequestQuery } from '../../validators/employee/employee.documentRequest.validator.js';

const idParam = (req: Request) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound('Document request not found');
  return id;
};
const actor = async (req: Request) => ({ userId: req.user!.id, access: await loadAccess(req), ip: req.ip ?? null });
const body = (req: Request) => (req.body ?? {}) as { ids: number[]; reason: string; version?: number };

/** HTTP layer for /api/document-requests (requests = accordions; items = one employee's document). */
export const documentRequestController = {
  /** Lists document requests (accordions) with their items in the viewer's scope. */
  async list(req: Request, res: Response) {
    res.json({ data: await service.list(await loadAccess(req), res.locals.query as DocumentRequestQuery) });
  },
  /** Form data for the Document Request dialog. */
  async options(req: Request, res: Response) {
    res.json(await service.options(await loadAccess(req)));
  },
  /** Fetches one document request with its items. */
  async get(req: Request, res: Response) {
    res.json(await service.get(await loadAccess(req), idParam(req)));
  },
  /** Creates a document request for the chosen employees. */
  async create(req: Request, res: Response) {
    res.status(HTTP_STATUS.CREATED).json(await service.create(await actor(req), req.body));
  },
  /** Edits a request (title, format, employees). */
  async update(req: Request, res: Response) {
    res.json(await service.update(await actor(req), idParam(req), req.body));
  },
  /** Deletes one document request. */
  async remove(req: Request, res: Response) {
    res.json(await service.removeGroups(await actor(req), [idParam(req)]));
  },
  /** Deletes several document requests at once. */
  async bulkRemove(req: Request, res: Response) {
    res.json(await service.removeGroups(await actor(req), body(req).ids));
  },
  /** What deleting one document request would affect, for the delete-confirmation dialog. */
  async usage(req: Request, res: Response) {
    res.json(await service.groupsUsage(await loadAccess(req), [idParam(req)]));
  },
  /** What deleting several document requests would affect, for the delete-confirmation dialog. */
  async bulkUsage(req: Request, res: Response) {
    res.json(await service.groupsUsage(await loadAccess(req), body(req).ids));
  },
  /** Fetches one employee's document (the row modal). */
  async item(req: Request, res: Response) {
    res.json(await service.item(await loadAccess(req), idParam(req)));
  },
  /** Uploads (or replaces) the file of a pending document, and/or its issue/expiry dates. */
  async upload(req: Request, res: Response) {
    res.json(await service.upload(await actor(req), idParam(req), req.body, req.file));
  },
  /** Removes the file of a pending document. */
  async removeFile(req: Request, res: Response) {
    res.json(await service.removeFile(await actor(req), idParam(req), sentVersion(req.query.version)));
  },
  /** Approves a document, copying it into the employee's profile. */
  async approve(req: Request, res: Response) {
    res.json(await service.approve(await actor(req), idParam(req), body(req).version));
  },
  /** Rejects a document with a reason. */
  async reject(req: Request, res: Response) {
    res.json(await service.reject(await actor(req), idParam(req), body(req).reason, body(req).version));
  },
  /** Asks again for a rejected document: back to pending with no file. */
  async requestAgain(req: Request, res: Response) {
    res.json(await service.requestAgain(await actor(req), idParam(req), body(req).version));
  },
  /** Bulk-approves the given documents, skipping any that fail. */
  async bulkApprove(req: Request, res: Response) {
    res.json(await service.bulk(await actor(req), 'approve', body(req).ids));
  },
  /** Bulk-rejects the given documents with a reason, skipping any that fail. */
  async bulkReject(req: Request, res: Response) {
    res.json(await service.bulk(await actor(req), 'reject', body(req).ids, body(req).reason));
  },
  /** Removes one employee's document from its request. */
  async removeItem(req: Request, res: Response) {
    res.json(await service.removeItems(await actor(req), [idParam(req)]));
  },
  /** Removes several employees' documents at once. */
  async bulkRemoveItems(req: Request, res: Response) {
    res.json(await service.removeItems(await actor(req), body(req).ids));
  },
};
