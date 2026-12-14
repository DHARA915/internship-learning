import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { DeleteUsage } from '@/components/common/DeleteConfirmationDialog';
import type { DisciplinaryAction, DisciplinaryKind, DisciplinaryInput, DisciplinaryListParams, DisciplinaryOptions } from '../types/disciplinary.types';

const disciplinaryActionsEndpoints = endpoints.disciplinaryActions;
const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

/** Multipart body: the form as JSON in `data`, plus the optional attachment. */
const form = (input: DisciplinaryInput, file?: File | null) => {
  const body = new FormData();
  body.append('data', JSON.stringify(input));
  if (file) body.append('attachment', file);
  return body;
};

/** /api/disciplinary-actions */
export const disciplinaryService = {
  list: async (params: DisciplinaryListParams) =>
    (await httpClient.get<{ data: DisciplinaryAction[] }>(disciplinaryActionsEndpoints.list + toQueryString({ ...params }))).data.data,
  actionTypes: async () => (await httpClient.get<{ data: DisciplinaryKind[] }>(disciplinaryActionsEndpoints.actionTypes)).data.data,
  options: async () => (await httpClient.get<DisciplinaryOptions>(disciplinaryActionsEndpoints.options)).data,
  create: async (input: DisciplinaryInput, file?: File | null) => (await httpClient.post<DisciplinaryAction>(disciplinaryActionsEndpoints.list, form(input, file), multipart)).data,
  update: async (id: number, input: DisciplinaryInput, file?: File | null) => (await httpClient.put<DisciplinaryAction>(disciplinaryActionsEndpoints.byId(id), form(input, file), multipart)).data,
  removeEmployee: async (id: number, employeeId: number) => (await httpClient.delete<DisciplinaryAction>(disciplinaryActionsEndpoints.employee(id, employeeId))).data,
  usage: async (ids: number[]) => {
    const { data } = ids.length === 1
      ? await httpClient.get<DeleteUsage>(disciplinaryActionsEndpoints.usageOne(ids[0]!))
      : await httpClient.post<DeleteUsage>(disciplinaryActionsEndpoints.usage, { ids });
    return data;
  },
  remove: async (ids: number[]) => {
    const { data } = ids.length === 1
      ? await httpClient.delete<{ deleted: number }>(disciplinaryActionsEndpoints.byId(ids[0]!))
      : await httpClient.post<{ deleted: number }>(disciplinaryActionsEndpoints.bulkDelete, { ids });
    return data.deleted;
  },
};
