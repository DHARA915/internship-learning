import type { Request, Response } from 'express';
import { HTTP_STATUS } from '../../constants/http.js';
import { preferenceService } from '../../services/auth/auth.preference.service.js';
import { preferenceKeySchema, type PreferenceBody } from '../../validators/auth/auth.preference.validator.js';

/** Validates the `:key` route param against the known preference keys. */
const keyOf = (req: Request) => preferenceKeySchema.parse(req.params.key);

/** /api/preferences — always the signed-in user's own. */
export const preferenceController = {
  /** All stored preferences for the signed-in user. */
  async list(req: Request, res: Response) {
    res.json(await preferenceService.list(req.user!.id));
  },

  /** Saves (creates or overwrites) one preference value for the signed-in user. */
  async save(req: Request, res: Response) {
    await preferenceService.save(req.user!.id, keyOf(req), (req.body as PreferenceBody).value);
    res.status(HTTP_STATUS.NO_CONTENT).end();
  },

  /** Removes one stored preference for the signed-in user. */
  async remove(req: Request, res: Response) {
    await preferenceService.remove(req.user!.id, keyOf(req));
    res.status(HTTP_STATUS.NO_CONTENT).end();
  },
};
