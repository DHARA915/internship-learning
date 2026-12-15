import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { OrgListParams, OrgRowMap, OrgType } from '../types/organization.types';

const organizationEndpoints = endpoints.organization;

export const organizationService = {
  async list<T extends OrgType>(type: T, params: OrgListParams): Promise<OrgRowMap[T][]> {
    return (await httpClient.get<{ data: OrgRowMap[T][] }>(organizationEndpoints.list(type) + toQueryString({ ...params }))).data.data;
  },
  async create<T extends OrgType>(type: T, body: Record<string, unknown>): Promise<OrgRowMap[T]> {
    return (await httpClient.post<OrgRowMap[T]>(organizationEndpoints.list(type), body)).data;
  },
  async update<T extends OrgType>(type: T, id: number, body: Record<string, unknown>): Promise<OrgRowMap[T]> {
    return (await httpClient.put<OrgRowMap[T]>(organizationEndpoints.byId(type, id), body)).data;
  },
  async usage(type: OrgType, ids: number[]): Promise<DeleteUsage> {
    const { data } = ids.length === 1
      ? await httpClient.get<DeleteUsage>(organizationEndpoints.usage(type, ids[0]!))
      : await httpClient.post<DeleteUsage>(organizationEndpoints.bulkUsage(type), { ids });
    return data;
  },
  async remove(type: OrgType, ids: number[]): Promise<number> {
    const { data } = ids.length === 1
      ? await httpClient.delete<{ deleted: number }>(organizationEndpoints.byId(type, ids[0]!))
      : await httpClient.post<{ deleted: number }>(organizationEndpoints.bulkDelete(type), { ids });
    return data.deleted;
  },
};
