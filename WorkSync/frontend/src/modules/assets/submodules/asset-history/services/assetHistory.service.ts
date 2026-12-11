import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { AssetHistoryPage, AssetHistoryParams } from '../types/assetHistory.types';

/** Assets → Asset History. */
export const assetHistoryService = {
  async list(params: AssetHistoryParams): Promise<AssetHistoryPage> { return (await httpClient.get<AssetHistoryPage>(endpoints.assets.history + toQueryString({ ...params }))).data; },
};
