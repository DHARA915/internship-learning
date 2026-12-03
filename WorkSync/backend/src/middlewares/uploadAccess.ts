import type { NextFunction, Request, Response } from 'express';
import { P } from '../constants/permissions.js';
import { AppError } from '../utils/AppError.js';
import { loadAccess } from './authorize.js';
import { accessService } from '../services/access/access.service.js';
import { uploadRepository } from '../repositories/access/access.upload.repository.js';

/** Private files → [who owns it, permission needed]. Photos stay visible to every signed-in user (like the org chart). */
const PRIVATE: [prefix: string, owner: (url: string) => Promise<number | undefined>, key: string][] = [
  ['/contracts/', uploadRepository.contractOwner, P.contract.view],
  ['/employee-documents/', uploadRepository.documentOwner, P.document.view],
];

/** Serves contract and employee documents only to users whose permission scope reaches that employee. */
export async function uploadAccess(req: Request, _res: Response, next: NextFunction) {
  const rule = PRIVATE.find(([prefix]) => req.path.startsWith(prefix));
  if (!rule) return next();
  const owner = await rule[1](`/uploads${req.path}`);
  if (owner === undefined) throw AppError.notFound();
  await accessService.requireReach(await loadAccess(req), rule[2], [owner]);
  next();
}
