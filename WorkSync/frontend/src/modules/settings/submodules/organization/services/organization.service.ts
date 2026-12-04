import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { OrgListParams, OrgRowMap, OrgType } from '../types/organization.types';

const e = endpoints.organization;

export const organizationService = {
  async list<T extends OrgType>(type: T, params: OrgListParams): Promise<OrgRowMap[T][]> {
    return (await httpClient.get<{ data: OrgRowMap[T][] }>(e.list(type) + toQueryString({ ...params }))).data.data;
  },
  async create<T extends OrgType>(type: T, body: Record<string, unknown>): Promise<OrgRowMap[T]> {
    return (await httpClient.post<OrgRowMap[T]>(e.list(type), body)).data;
  },
  async update<T extends OrgType>(type: T, id: number, body: Record<string, unknown>): Promise<OrgRowMap[T]> {
    return (await httpClient.put<OrgRowMap[T]>(e.byId(type, id), body)).data;
  },
  async remove(type: OrgType, ids: number[]): Promise<number> {
    const { data } = ids.length === 1
      ? await httpClient.delete<{ deleted: number }>(e.byId(type, ids[0]!))
      : await httpClient.post<{ deleted: number }>(e.bulkDelete(type), { ids });
    return data.deleted;
  },
};
