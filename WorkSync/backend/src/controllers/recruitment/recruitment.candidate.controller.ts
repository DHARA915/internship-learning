import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { candidateService } from '../../services/recruitment/recruitment.candidate.service.js';
import type { CandidateQuery } from '../../validators/recruitment/recruitment.candidate.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

const form = (req: Request) => ({ data: (req.body as { data?: unknown } | undefined)?.data, file: req.file });

/** HTTP layer for Recruitment → Candidates. */
export const candidateController = {
  async list(req: Request, res: Response) { res.json(await candidateService.list(await loadAccess(req), res.locals.query as CandidateQuery)); },
  async get(req: Request, res: Response) { res.json(await candidateService.get(await loadAccess(req), idParam(req, 'Candidate'))); },
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await candidateService.create(await actor(req), form(req))); },
  async update(req: Request, res: Response) { res.json(await candidateService.update(await actor(req), idParam(req, 'Candidate'), form(req))); },
  async remove(req: Request, res: Response) { res.json(await candidateService.remove(await actor(req), idParam(req, 'Candidate'))); },

  async listNotes(req: Request, res: Response) { res.json(await candidateService.listNotes(await loadAccess(req), idParam(req, 'Candidate'))); },
  async addNote(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await candidateService.addNote(await actor(req), idParam(req, 'Candidate'), req.body)); },
  async removeNote(req: Request, res: Response) { res.json(await candidateService.removeNote(await actor(req), idParam(req, 'Note', 'noteId'))); },

  async listSkillZones(req: Request, res: Response) { res.json(await candidateService.listSkillZones(await loadAccess(req), idParam(req, 'Candidate'))); },
  async addSkillZone(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await candidateService.addSkillZone(await actor(req), idParam(req, 'Candidate'), req.body)); },
  async removeSkillZone(req: Request, res: Response) { res.json(await candidateService.removeSkillZone(await actor(req), idParam(req, 'Entry', 'entryId'))); },
};
