import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { RotationAssign, RotationAssignInput, RotationAssignListParams, RotationKind, RotationOptions } from '../types/rotationAssign.types';

const ENDPOINTS_BY_KIND = { shift: endpoints.rotatingShiftAssigns, work_type: endpoints.rotatingWorkTypeAssigns } as const;

/** /api/rotating-shift-assigns and /api/rotating-work-type-assigns */
export const rotationAssignService = {
  endpoints: (kind: RotationKind) => ENDPOINTS_BY_KIND[kind],
  list: async (kind: RotationKind, params: RotationAssignListParams) => (await httpClient.get<{ data: RotationAssign[] }>(ENDPOINTS_BY_KIND[kind].list + toQueryString({ ...params }))).data.data,
  options: async (kind: RotationKind) => (await httpClient.get<RotationOptions>(ENDPOINTS_BY_KIND[kind].options)).data,
  create: async (kind: RotationKind, input: RotationAssignInput) => (await httpClient.post<{ created: number; closed_requests: number }>(ENDPOINTS_BY_KIND[kind].list, input)).data,
  update: async (kind: RotationKind, id: number, input: RotationAssignInput) => (await httpClient.put<RotationAssign>(ENDPOINTS_BY_KIND[kind].byId(id), input)).data,
  /** Archive (`active` false) or unarchive rows; rows the user may not change are skipped. */
  setActive: async (kind: RotationKind, ids: number[], active: boolean) =>
    (await httpClient.post<{ done: number; skipped: number; errors: string[] }>(ENDPOINTS_BY_KIND[kind].bulkActive, { ids, active })).data,
  remove: async (kind: RotationKind, ids: number[]) => {
    const { data } = ids.length === 1
      ? await httpClient.delete<{ deleted: number }>(ENDPOINTS_BY_KIND[kind].byId(ids[0]!))
      : await httpClient.post<{ deleted: number }>(ENDPOINTS_BY_KIND[kind].bulkDelete, { ids });
    return data.deleted;
  },
};
