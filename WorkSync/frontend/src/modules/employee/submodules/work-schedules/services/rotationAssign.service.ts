import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { RotationAssign, RotationAssignInput, RotationAssignListParams, RotationKind, RotationOptions } from '../types/rotationAssign.types';

const E = { shift: endpoints.rotatingShiftAssigns, work_type: endpoints.rotatingWorkTypeAssigns } as const;

/** /api/rotating-shift-assigns and /api/rotating-work-type-assigns */
export const rotationAssignService = {
  endpoints: (kind: RotationKind) => E[kind],
  list: async (kind: RotationKind, params: RotationAssignListParams) => (await httpClient.get<{ data: RotationAssign[] }>(E[kind].list + toQueryString({ ...params }))).data.data,
  options: async (kind: RotationKind) => (await httpClient.get<RotationOptions>(E[kind].options)).data,
  create: async (kind: RotationKind, input: RotationAssignInput) => (await httpClient.post<{ created: number; closed_requests: number }>(E[kind].list, input)).data,
  update: async (kind: RotationKind, id: number, input: RotationAssignInput) => (await httpClient.put<RotationAssign>(E[kind].byId(id), input)).data,
  /** Archive (`active` false) or unarchive rows; rows the user may not change are skipped. */
  setActive: async (kind: RotationKind, ids: number[], active: boolean) =>
    (await httpClient.post<{ done: number; skipped: number; errors: string[] }>(E[kind].bulkActive, { ids, active })).data,
  remove: async (kind: RotationKind, ids: number[]) => {
    const { data } = ids.length === 1
      ? await httpClient.delete<{ deleted: number }>(E[kind].byId(ids[0]!))
      : await httpClient.post<{ deleted: number }>(E[kind].bulkDelete, { ids });
    return data.deleted;
  },
};
