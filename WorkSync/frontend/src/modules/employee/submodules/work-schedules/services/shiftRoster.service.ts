import { httpClient } from '@/services/http/httpClient';
import { endpoints } from '@/services/http/endpoints';
import { toQueryString } from '@/utils/url';
import type { ShiftRoster, ShiftRosterEntryInput, ShiftRosterParams } from '../types/shiftRoster.types';

const e = endpoints.shiftRoster;

/** /api/shift-roster */
export const shiftRosterService = {
  list: async (params: ShiftRosterParams) => (await httpClient.get<ShiftRoster>(e.list + toQueryString({ ...params }))).data,
  options: async () => (await httpClient.get<{ employees: { id: number; name: string; badge_id: string | null }[]; shifts: { id: number; name: string }[] }>(e.options)).data,
  edit: async (input: ShiftRosterEntryInput) => (await httpClient.put<{ updated: number }>(e.entries, input)).data,
  /** Downloads the CSV (the current filters). */
  exportCsv(params: ShiftRosterParams) {
    window.location.href = `${httpClient.defaults.baseURL}${e.export}${toQueryString({ ...params })}`;
  },
};
