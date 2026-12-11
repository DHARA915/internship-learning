import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { AssetCategory, AssetCategoryBody, AssetCategoryParams } from '../types/assetCategory.types';

const api = endpoints.assets;

/** Assets → Asset Categories. */
export const assetCategoryService = {
  async list(params: AssetCategoryParams = {}): Promise<AssetCategory[]> { return (await httpClient.get<{ data: AssetCategory[] }>(api.categories + toQueryString({ ...params }))).data.data; },
  async create(body: AssetCategoryBody): Promise<AssetCategory> { return (await httpClient.post<AssetCategory>(api.categories, body)).data; },
  async update(id: number, body: AssetCategoryBody): Promise<AssetCategory> { return (await httpClient.put<AssetCategory>(api.category(id), body)).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.category(id)); },
};
