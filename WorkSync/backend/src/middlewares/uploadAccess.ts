import type { NextFunction, Request, Response } from 'express';
import { PERMISSION_KEYS } from '../permissions/index.js';
import { AppError } from '../utils/AppError.js';
import { loadAccess } from './authorize.js';
import { accessService } from '../services/access/access.service.js';
import { uploadRepository } from '../repositories/access/access.upload.repository.js';
import { documentRequestRepository } from '../repositories/employee/employee.documentRequest.repository.js';
import { policyService } from '../services/employee/employee.policy.service.js';
import { leaveRequestService } from '../services/leave/leave.request.service.js';
import { myAssetService } from '../services/asset/asset.myAsset.service.js';
import { disciplinaryService } from '../services/employee/employee.disciplinary.service.js';
import { candidateService } from '../services/recruitment/recruitment.candidate.service.js';

/** Private files → [who owns it, permission needed]. Photos stay visible to every signed-in user (like the org chart). */
const PRIVATE: [prefix: string, owner: (url: string) => Promise<number | undefined>, key: string][] = [
  ['/contracts/', uploadRepository.contractOwner, PERMISSION_KEYS.contract.view],
  ['/employee-documents/', uploadRepository.documentOwner, PERMISSION_KEYS.document.view],
  ['/document-requests/', documentRequestRepository.fileOwner, PERMISSION_KEYS.documentRequest.view],
];

/** Serves contract and employee documents only to users whose permission scope reaches that employee. */
export async function uploadAccess(req: Request, _res: Response, next: NextFunction) {
  // Policy files: only for users who may read that policy (its audience, or HR).
  if (req.path.startsWith('/policies/')) {
    await policyService.requireFileAccess(await loadAccess(req), `/uploads${req.path}`);
    return next();
  }
  // Disciplinary action files: only for users who can see that action.
  if (req.path.startsWith('/disciplinary-actions/')) {
    await disciplinaryService.requireFileAccess(await loadAccess(req), `/uploads${req.path}`);
    return next();
  }
  // Leave request attachments: the employee who made the request (approvers are added with Leave Requests).
  if (req.path.startsWith('/leave-requests/')) {
    await leaveRequestService.requireFileAccess(await loadAccess(req), `/uploads${req.path}`);
    return next();
  }
  // Hand-over and return photos: the employee they concern and the HR roles that see requests and returns.
  if (req.path.startsWith('/asset-images/')) {
    await myAssetService.requireFileAccess(await loadAccess(req), `/uploads${req.path}`);
    return next();
  }
  // Candidate résumés: only users whose Candidates view scope reaches that candidate.
  if (req.path.startsWith('/candidate-resumes/')) {
    await candidateService.requireFileAccess(await loadAccess(req), `/uploads${req.path}`);
    return next();
  }
  const rule = PRIVATE.find(([prefix]) => req.path.startsWith(prefix));
  if (!rule) return next();
  const owner = await rule[1](`/uploads${req.path}`);
  if (owner === undefined) throw AppError.notFound();
  await accessService.requireReach(await loadAccess(req), rule[2], [owner]);
  next();
}
