import fs from 'node:fs';
import type { Request, Response } from 'express';
import { AppError } from '../../utils/AppError.js';
import { employeeProfileService as service } from '../../services/employee/employee.profile.service.js';
import { documentTitleSchema, type HistoryQuery, type NoteInput } from '../../validators/employee/employee.profile.validator.js';
import { actor, idParam } from './employee.employees.controller.js';
import { loadAccess as acc } from '../../middlewares/authorize.js';

const childId = (req: Request, name: string, label: string) => {
  const id = Number(req.params[name]);
  if (!Number.isInteger(id) || id < 1) throw AppError.notFound(`${label} not found`);
  return id;
};

/** HTTP layer for /api/employees/:id/{notes,documents,history}. */
export const employeeProfileController = {
  async notes(req: Request, res: Response) {
    res.json(await service.notes(await acc(req), idParam(req)));
  },
  async addNote(req: Request, res: Response) {
    res.status(201).json(await service.addNote(await acc(req), idParam(req), (req.body as NoteInput).description, actor(req)));
  },
  async removeNote(req: Request, res: Response) {
    res.json(await service.removeNote(await acc(req), idParam(req), childId(req, 'noteId', 'Note')));
  },

  async documents(req: Request, res: Response) {
    res.json(await service.documents(await acc(req), idParam(req)));
  },
  /** Multipart: `document` file + `title` text (validated after the upload middleware). */
  async addDocument(req: Request, res: Response) {
    const access = await acc(req).catch((err: unknown) => { fs.rm(req.file!.path, { force: true }, () => {}); throw err; });
    const parsed = documentTitleSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      fs.rm(req.file!.path, { force: true }, () => {});
      throw AppError.unprocessable('Please correct the highlighted fields', { title: parsed.error.issues[0]?.message ?? 'Invalid title' });
    }
    res.status(201).json(await service.addDocument(access, idParam(req), parsed.data.title, req.file!, actor(req)));
  },
  async removeDocument(req: Request, res: Response) {
    res.json(await service.removeDocument(await acc(req), idParam(req), childId(req, 'docId', 'Document')));
  },

  async history(req: Request, res: Response) {
    res.json(await service.history(await acc(req), idParam(req), res.locals.query as HistoryQuery));
  },
};
