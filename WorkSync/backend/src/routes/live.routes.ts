import { Router } from 'express';
import { P } from '../constants/permissions.js';
import { loadAccess } from '../middlewares/authorize.js';
import { accessService } from '../services/access/access.service.js';
import { LIVE_TOPICS, liveEvents } from '../utils/liveEvents.js';

/** The permission that lets someone follow each topic (the same one its list needs). */
export const TOPIC_PERMISSION: Record<string, string> = {
  [LIVE_TOPICS.shiftRequests]: P.shiftRequest.view,
  [LIVE_TOPICS.workTypeRequests]: P.workTypeRequest.view,
  [LIVE_TOPICS.documentRequests]: P.documentRequest.view,
  [LIVE_TOPICS.policies]: P.policy.view,
  [LIVE_TOPICS.rotatingShifts]: P.rotatingShift.view,
  [LIVE_TOPICS.rotatingWorkTypes]: P.rotatingWorkType.view,
  [LIVE_TOPICS.shiftRoster]: P.shiftRoster.view,
};

/** GET /api/live?topics=a,b,c — one live-update stream for everything the open page follows. Topics the user may not view are left out. */
export const liveRouter = Router();
liveRouter.get('/', liveEvents.streamMany(async (req) => {
  const access = await loadAccess(req);
  const asked = String(req.query.topics ?? '').split(',').map((topic) => topic.trim()).filter((topic) => topic in TOPIC_PERMISSION);
  return asked.filter((text) => accessService.can(access, TOPIC_PERMISSION[text]!));
}));
