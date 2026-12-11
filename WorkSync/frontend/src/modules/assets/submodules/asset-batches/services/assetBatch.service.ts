import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { AssetBatch, AssetBatchBody, AssetBatchParams } from '../types/assetBatch.types';

const api = endpoints.assets;

/** Assets → Asset Batches. */
export const assetBatchService = {
  async list(params: AssetBatchParams = {}): Promise<AssetBatch[]> { return (await httpClient.get<{ data: AssetBatch[] }>(api.batches + toQueryString({ ...params }))).data.data; },
  async create(body: AssetBatchBody): Promise<AssetBatch> { return (await httpClient.post<AssetBatch>(api.batches, body)).data; },
  async update(id: number, body: AssetBatchBody): Promise<AssetBatch> { return (await httpClient.put<AssetBatch>(api.batch(id), body)).data; },
  async remove(id: number): Promise<void> { await httpClient.delete(api.batch(id)); },
};
