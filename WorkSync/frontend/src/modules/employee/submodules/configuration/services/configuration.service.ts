import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { ConfigListParams, ConfigRowMap, ConfigType } from '../types/configuration.types';

const configurationEndpoints = endpoints.configuration;

/** /api/configuration/:type */
export const configurationService = {
  async list<T extends ConfigType>(type: T, params: ConfigListParams): Promise<ConfigRowMap[T][]> {
    return (await httpClient.get<{ data: ConfigRowMap[T][] }>(configurationEndpoints.list(type) + toQueryString({ ...params }))).data.data;
  },
  async create<T extends ConfigType>(type: T, body: Record<string, unknown>): Promise<ConfigRowMap[T]> {
    return (await httpClient.post<ConfigRowMap[T]>(configurationEndpoints.list(type), body)).data;
  },
  async update<T extends ConfigType>(type: T, id: number, body: Record<string, unknown>): Promise<ConfigRowMap[T]> {
    return (await httpClient.put<ConfigRowMap[T]>(configurationEndpoints.byId(type, id), body)).data;
  },
  async remove(type: ConfigType, ids: number[]): Promise<number> {
    const { data } = ids.length === 1
      ? await httpClient.delete<{ deleted: number }>(configurationEndpoints.byId(type, ids[0]!))
      : await httpClient.post<{ deleted: number }>(configurationEndpoints.bulkDelete(type), { ids });
    return data.deleted;
  },
};
