import { Router } from 'express';
import { PERMISSION_KEYS as keys } from '../../permissions/index.js';
import { authorize } from '../../middlewares/authorize.js';
import { validateQuery } from '../../middlewares/validate.js';
import { uploadCandidateForm } from '../../middlewares/upload.js';
import { candidateController } from '../../controllers/recruitment/recruitment.candidate.controller.js';
import { candidateQuerySchema } from '../../validators/recruitment/recruitment.candidate.validator.js';

/** /api/recruitment/candidates: the service checks the same keys again, applies the "own" scope and validates the body. */
export const candidateRouter = Router();
candidateRouter.get('/', authorize(keys.candidate.view), validateQuery(candidateQuerySchema), candidateController.list);
candidateRouter.get('/filter-options', authorize(keys.candidate.view), candidateController.filterOptions);
candidateRouter.post('/', authorize(keys.candidate.create), uploadCandidateForm, candidateController.create);
candidateRouter.get('/:id', authorize(keys.candidate.view), candidateController.get);
candidateRouter.put('/:id', authorize(keys.candidate.edit), uploadCandidateForm, candidateController.update);
candidateRouter.get('/:id/usage', authorize(keys.candidate.delete), candidateController.usage);
candidateRouter.delete('/:id', authorize(keys.candidate.delete), candidateController.remove);

candidateRouter.get('/:id/notes', authorize(keys.candidate.view), candidateController.listNotes);
candidateRouter.post('/:id/notes', authorize(keys.candidate.edit), candidateController.addNote);
candidateRouter.delete('/notes/:noteId', authorize(keys.candidate.edit), candidateController.removeNote);

candidateRouter.get('/:id/skill-zones', authorize(keys.candidate.view), candidateController.listSkillZones);
candidateRouter.post('/:id/skill-zones', authorize(keys.candidate.edit), candidateController.addSkillZone);
candidateRouter.delete('/skill-zones/:entryId', authorize(keys.candidate.edit), candidateController.removeSkillZone);
