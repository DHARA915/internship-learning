import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';

/** The signed-in user's saved screen choices (list columns, profile tabs …), keyed like "employee.listColumns". */
export const preferenceService = {
  async list(): Promise<Record<string, unknown>> {
    const { data } = await httpClient.get<Record<string, unknown>>(endpoints.preferences.root);
    return data;
  },
  async save(key: string, value: unknown): Promise<void> {
    await httpClient.put(endpoints.preferences.byKey(key), { value });
  },
};
