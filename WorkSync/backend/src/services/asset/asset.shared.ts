import path from 'node:path';
import { LIVE_TOPICS, liveEvents } from '../../utils/liveEvents.js';
import { auditService } from '../audit/audit.log.service.js';
import type { Actor } from '../shared/service.helpers.js';

/** One line in the audit log, e.g. audit(actor, 'asset_category', 'create', 7, { name }) → action `asset.asset_category.create`. */
export const audit = (actor: Actor, entity: string, what: string, targetId: number | null, details: Record<string, unknown>) =>
  auditService.record({ actorId: actor.userId, action: `asset.${entity}.${what}`, targetType: `asset_${entity}`, targetId, ip: actor.ip ?? null, details });

/** Every open Assets screen reloads its lists when anything in the module changes (the `assets` live topic). */
export const assetsChanged = () => liveEvents.publish(LIVE_TOPICS.assets);

/** The saved path of an uploaded hand-over or return photo. */
export const imageUrl = (file: Express.Multer.File) => `/uploads/asset-images/${path.basename(file.path)}`;

/** Multipart form: `data` (JSON) and an optional `image` file. */
export type ImageForm = { data?: unknown; file?: Express.Multer.File };
