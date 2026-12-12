import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { ApproveBody, AssetChoice, AssetRequest, CategoryChoice, AssetReturn, MyAsset, MyAssetParams, Paged, RequestBody, RequestParams, ReturnBody, ReturnParams, UnitChoice } from '../types/requestAllocation.types';

const api = endpoints.assets;

/** Multipart body: the form as JSON in `data`, plus the optional photo (`image`). */
const form = (body: object, file?: File | null) => {
  const data = new FormData();
  data.append('data', JSON.stringify(body));
  if (file) data.append('image', file);
  return data;
};

/** Assets → Request and Allocation: My Assets, Asset Requests and Return Requests. */
export const requestAllocationService = {
  async myAssets(params: MyAssetParams): Promise<Paged<MyAsset>> { return (await httpClient.get<Paged<MyAsset>>(api.myAssets + toQueryString({ ...params }))).data; },
  async askableCategories(): Promise<CategoryChoice[]> { return (await httpClient.get<{ data: CategoryChoice[] }>(api.myAssetChoices)).data.data; },
  async ask(body: RequestBody): Promise<MyAsset> { return (await httpClient.post<MyAsset>(api.myAssets, body)).data; },
  async change(id: number, body: RequestBody): Promise<MyAsset> { return (await httpClient.put<MyAsset>(api.myAsset(id), body)).data; },
  async withdraw(id: number): Promise<void> { await httpClient.delete(api.myAsset(id)); },
  async giveBack(id: number, body: ReturnBody, file?: File | null): Promise<MyAsset> { return (await httpClient.post<MyAsset>(api.myAssetReturn(id), form(body, file))).data; },
  async changeReturn(id: number, body: ReturnBody, file?: File | null): Promise<MyAsset> { return (await httpClient.put<MyAsset>(api.myAssetReturn(id), form(body, file))).data; },
  async withdrawReturn(id: number): Promise<void> { await httpClient.delete(api.myAssetReturn(id)); },

  async requests(params: RequestParams): Promise<Paged<AssetRequest>> { return (await httpClient.get<Paged<AssetRequest>>(api.requests + toQueryString({ ...params }))).data; },
  async assetChoices(): Promise<AssetChoice[]> { return (await httpClient.get<{ data: AssetChoice[] }>(api.requestChoices)).data.data; },
  async units(assetId: number): Promise<UnitChoice[]> { return (await httpClient.get<{ data: UnitChoice[] }>(api.requestItems(assetId))).data.data; },
  async approveRequest(id: number, body: ApproveBody, file?: File | null): Promise<AssetRequest> { return (await httpClient.post<AssetRequest>(api.requestAction(id, 'approve'), form(body, file))).data; },
  async rejectRequest(id: number, reason: string): Promise<AssetRequest> { return (await httpClient.post<AssetRequest>(api.requestAction(id, 'reject'), { reason })).data; },

  async returns(params: ReturnParams): Promise<Paged<AssetReturn>> { return (await httpClient.get<Paged<AssetReturn>>(api.returns + toQueryString({ ...params }))).data; },
  async approveReturn(id: number): Promise<AssetReturn> { return (await httpClient.post<AssetReturn>(api.returnAction(id, 'approve'))).data; },
  async rejectReturn(id: number, reason: string): Promise<AssetReturn> { return (await httpClient.post<AssetReturn>(api.returnAction(id, 'reject'), { reason })).data; },
};
