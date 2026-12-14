import { PERMISSION_KEYS } from '../../permissions/index.js';
import { accessService } from '../access/access.service.js';
import { assetHistoryRepository } from '../../repositories/asset/asset.history.repository.js';
import type { AssetHistoryQuery } from '../../validators/asset/asset.history.validator.js';
import type { ResolvedAccess } from '../../types/access/access.types.js';

/** Assets → Asset History: read-only, company-wide (HR executive, HR manager and Admin). */
export const assetHistoryService = {
  /** Lists hand-over history rows. */
  async list(access: ResolvedAccess, query: AssetHistoryQuery) {
    accessService.require(access, PERMISSION_KEYS.assetHistory.view);
    const { rows, total } = await assetHistoryRepository.list(query);
    return { data: rows, total, page: query.page, per_page: query.per_page };
  },
};
