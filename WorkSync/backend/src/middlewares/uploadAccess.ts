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

/** Private files → [who owns it, permission needed]. */
const PRIVATE: [prefix: string, owner: (url: string) => Promise<number | undefined>, key: string][] = [
  ['/contracts/', uploadRepository.contractOwner, PERMISSION_KEYS.contract.view],
  ['/employee-documents/', uploadRepository.documentOwner, PERMISSION_KEYS.document.view],
  ['/document-requests/', documentRequestRepository.fileOwner, PERMISSION_KEYS.documentRequest.view],
];

/** Employee photos: the one folder every signed-in user may read (like the org chart). */
const OPEN_FOLDER = '/employees/';

/**
 * The file asked for, as the folders on disk see it: '/<folder>/<file>', or null for any other spelling. The same file can be written in many ways in an address
 * ('/%63ontracts/a.pdf', '//contracts/a.pdf', '/./contracts/a.pdf'), and the code that sends the file understands them all, so a rule that only looked at the
 * address as typed could be walked around.
 */
export function uploadPathOf(requestPath: string): string | null {
  let decoded: string;
  try { decoded = decodeURIComponent(requestPath); } catch { return null; }
  return /^\/[a-z][a-z-]*\/[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(decoded) ? decoded : null;
}

/** Every file is refused unless a rule below allows it: a folder nobody wrote a rule for is not served at all. */
export async function uploadAccess(req: Request, _res: Response, next: NextFunction) {
  const filePath = uploadPathOf(req.path);
  if (!filePath) throw AppError.notFound();
  const url = `/uploads${filePath}`;
  if (filePath.startsWith(OPEN_FOLDER)) return next();
  // Policy files: only for users who may read that policy (its audience, or HR).
  if (filePath.startsWith('/policies/')) {
    await policyService.requireFileAccess(await loadAccess(req), url);
    return next();
  }
  // Disciplinary action files: only for users who can see that action.
  if (filePath.startsWith('/disciplinary-actions/')) {
    await disciplinaryService.requireFileAccess(await loadAccess(req), url);
    return next();
  }
  // Leave request attachments: the employee who made the request (approvers are added with Leave Requests).
  if (filePath.startsWith('/leave-requests/')) {
    await leaveRequestService.requireFileAccess(await loadAccess(req), url);
    return next();
  }
  // Hand-over and return photos: the employee they concern and the HR roles that see requests and returns.
  if (filePath.startsWith('/asset-images/')) {
    await myAssetService.requireFileAccess(await loadAccess(req), url);
    return next();
  }
  // Candidate resumes: only users whose Candidates view scope reaches that candidate.
  if (filePath.startsWith('/candidate-resumes/')) {
    await candidateService.requireFileAccess(await loadAccess(req), url);
    return next();
  }
  const rule = PRIVATE.find(([prefix]) => filePath.startsWith(prefix));
  if (!rule) throw AppError.notFound();
  const owner = await rule[1](url);
  if (owner === undefined) throw AppError.notFound();
  await accessService.requireReach(await loadAccess(req), rule[2], [owner]);
  next();
}
