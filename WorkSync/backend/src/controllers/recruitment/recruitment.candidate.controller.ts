import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { loadAccess } from '../../middlewares/authorize.js';
import { candidateService } from '../../services/recruitment/recruitment.candidate.service.js';
import type { CandidateQuery } from '../../validators/recruitment/recruitment.candidate.validator.js';
import { actor, idParam } from '../shared/request.helpers.js';

const form = (req: Request) => ({ data: (req.body as { data?: unknown } | undefined)?.data, file: req.file });

/** HTTP layer for Recruitment → Candidates. */
export const candidateController = {
  /** Lists candidates. */
  async list(req: Request, res: Response) { res.json(await candidateService.list(await loadAccess(req), res.locals.query as CandidateQuery, req.user!.id)); },
  /** The Recruitment and Source choices for the Candidates filter. */
  async filterOptions(req: Request, res: Response) { res.json(await candidateService.filterOptions(await loadAccess(req))); },
  /** One candidate by id. */
  async get(req: Request, res: Response) { res.json(await candidateService.get(await loadAccess(req), idParam(req, 'Candidate'), req.user!.id)); },
  /** Creates a candidate (multipart: JSON `data` plus the resume file). */
  async create(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await candidateService.create(await actor(req), form(req))); },
  /** Updates a candidate's details and status. */
  async update(req: Request, res: Response) { res.json(await candidateService.update(await actor(req), idParam(req, 'Candidate'), form(req))); },
  /** What deleting a candidate would affect, for the delete-confirmation dialog. */
  async usage(req: Request, res: Response) { res.json(await candidateService.usage(await loadAccess(req), idParam(req, 'Candidate'))); },
  /** Deletes a candidate. */
  async remove(req: Request, res: Response) { res.json(await candidateService.remove(await actor(req), idParam(req, 'Candidate'))); },

  /** Lists a candidate's notes. */
  async listNotes(req: Request, res: Response) { res.json(await candidateService.listNotes(await loadAccess(req), idParam(req, 'Candidate'))); },
  /** Adds a note to a candidate. */
  async addNote(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await candidateService.addNote(await actor(req), idParam(req, 'Candidate'), req.body)); },
  /** Deletes a candidate note. */
  async removeNote(req: Request, res: Response) { res.json(await candidateService.removeNote(await actor(req), idParam(req, 'Note', 'noteId'))); },

  /** Lists the skill zones a candidate is in. */
  async listSkillZones(req: Request, res: Response) { res.json(await candidateService.listSkillZones(await loadAccess(req), idParam(req, 'Candidate'))); },
  /** Adds a candidate to a skill zone. */
  async addSkillZone(req: Request, res: Response) { res.status(HTTP_STATUS.CREATED).json(await candidateService.addSkillZone(await actor(req), idParam(req, 'Candidate'), req.body)); },
  /** Removes a candidate from a skill zone. */
  async removeSkillZone(req: Request, res: Response) { res.json(await candidateService.removeSkillZone(await actor(req), idParam(req, 'Entry', 'entryId'))); },
};
