import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { AssetBody, AssetCreateBody, AssetDetail, AssetItem, AssetItemBody, AssetItemParams, AssetPage, AssetParams, AssetPreview, AssetPreviewParams } from '../types/asset.types';

const api = endpoints.assets;

/** Assets → Assets and their items. */
export const assetService = {
  async list(params: AssetParams): Promise<AssetPage> { return (await httpClient.get<AssetPage>(api.assets + toQueryString({ ...params }))).data; },
  async get(id: number): Promise<AssetDetail> { return (await httpClient.get<AssetDetail>(api.asset(id))).data; },
  async usage(id: number): Promise<DeleteUsage> { return (await httpClient.get<DeleteUsage>(api.assetUsage(id))).data; },
  async preview(params: AssetPreviewParams): Promise<AssetPreview> { return (await httpClient.get<AssetPreview>(api.assetPreview + toQueryString({ ...params }))).data; },
  async create(body: AssetCreateBody): Promise<AssetDetail> { return (await httpClient.post<AssetDetail>(api.assets, body)).data; },
  async update(id: number, body: AssetBody): Promise<AssetDetail> { return (await httpClient.put<AssetDetail>(api.asset(id), body)).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.asset(id)); },
  async items(id: number, params: AssetItemParams = {}): Promise<AssetItem[]> { return (await httpClient.get<{ data: AssetItem[] }>(api.assetItems(id) + toQueryString({ ...params }))).data.data; },
  async duplicateItem(id: number, itemId: number): Promise<AssetItem> { return (await httpClient.post<AssetItem>(api.assetItemDuplicate(id, itemId))).data; },
  async updateItem(id: number, itemId: number, body: AssetItemBody): Promise<AssetItem> { return (await httpClient.put<AssetItem>(api.assetItem(id, itemId), body)).data; },
  async removeItem(id: number, itemId: number): Promise<void> { await httpClient.delete(api.assetItem(id, itemId)); },
};

